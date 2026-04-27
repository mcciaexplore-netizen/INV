import secrets

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import signing
from django.utils.timezone import now
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from django.db import transaction as db_transaction
from apps.notifications.constants import LOGIN, PASSWORD_CHANGED
from apps.notifications.services import log_action
from ..serializers import (
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    SetPasswordSerializer,
)
from ..throttles import LoginRateThrottle, PasswordResetRateThrottle, TokenRefreshRateThrottle

User = get_user_model()

REFRESH_COOKIE = 'msme_refresh_token'


def _set_refresh_cookie(response, refresh_token):
    response.set_cookie(
        key=REFRESH_COOKIE,
        value=str(refresh_token),
        max_age=60 * 60 * 24 * 30,  # 30 days
        httponly=True,
        samesite='Strict',
        secure=not settings.DEBUG,
        path='/api/auth/',
    )


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [LoginRateThrottle]

    @db_transaction.atomic
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        identifier = serializer.validated_data['identifier']
        password = serializer.validated_data['password']

        # Allow login by email or mobile
        user = (
            User.objects.filter(email=identifier).first()
            or User.objects.filter(mobile=identifier).first()
        )

        if not user or not user.check_password(password):
            return Response(
                {'detail': 'Invalid credentials.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if not user.is_active:
            return Response(
                {'detail': 'Account is deactivated. Contact the owner.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        refresh = RefreshToken.for_user(user)

        user.last_login = now()
        user.save(update_fields=['last_login'])

        # Write audit log inside the same atomic block so login + audit are consistent
        log_action(
            user=user,
            action_type=LOGIN,
            entity_type='User',
            entity_id=user.id,
            data_snapshot={'email': user.email},
        )

        response = Response({
            'access': str(refresh.access_token),
            'user': {
                'id': str(user.id),
                'name': user.name,
                'email': user.email,
                'role': user.role,
                'um_access_granted': user.um_access_granted,
                'force_password_change': user.force_password_change,
            },
        })
        _set_refresh_cookie(response, refresh)
        return response


class TokenRefreshView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [TokenRefreshRateThrottle]

    def post(self, request):
        token_str = request.COOKIES.get(REFRESH_COOKIE)
        if not token_str:
            return Response(
                {'detail': 'Refresh token not found.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            refresh = RefreshToken(token_str)
            user_id = refresh.payload.get('user_id')
            inactive_user = User.objects.filter(id=user_id, is_active=False).first()
            if inactive_user:
                return Response(
                    {
                        'detail': 'Account is deactivated.',
                        'deactivated_by_name': inactive_user.deactivated_by_name,
                        'deactivated_by_role': inactive_user.deactivated_by_role,
                    },
                    status=status.HTTP_401_UNAUTHORIZED,
                )
            if not User.objects.filter(id=user_id).exists():
                return Response(
                    {'detail': 'Account not found.'},
                    status=status.HTTP_401_UNAUTHORIZED,
                )
            response = Response({'access': str(refresh.access_token)})
            # Rotate the cookie with the new refresh token
            _set_refresh_cookie(response, refresh)
            return response
        except TokenError:
            return Response(
                {'detail': 'Refresh token is invalid or expired.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        token_str = request.COOKIES.get(REFRESH_COOKIE)
        if token_str:
            try:
                token = RefreshToken(token_str)
                token.blacklist()
            except TokenError:
                pass  # Already expired/invalid — still clear the cookie
        response = Response({'detail': 'Logged out.'})
        response.delete_cookie(REFRESH_COOKIE, path='/api/auth/')
        return response


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data['email']
        user = User.objects.filter(email=email, is_active=True).first()

        # Always return 200 to prevent email enumeration
        if user:
            # Embed a hash prefix of the current password so the token is
            # automatically invalidated after a successful reset (password changes).
            token = signing.dumps(
                {'user_id': str(user.id), 'pw_hash': user.password[:16]},
                salt='password-reset',
            )
            reset_url = f"{settings.FRONTEND_URL}/reset-password?token={token}"
            _send_password_reset_email(user.email, reset_url)

        return Response({'detail': 'If that email is registered, a reset link has been sent.'})


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        token = serializer.validated_data['token']
        data = None

        # Try user-initiated reset first (48 hours), then admin-generated (2 hours)
        for salt, max_age in [('password-reset', 60 * 60 * 24 * 2), ('admin-password-reset', 60 * 60 * 2)]:
            try:
                data = signing.loads(token, salt=salt, max_age=max_age)
                break
            except signing.SignatureExpired:
                return Response({'detail': 'Reset link has expired.'}, status=status.HTTP_400_BAD_REQUEST)
            except signing.BadSignature:
                continue

        if data is None:
            return Response({'detail': 'Invalid reset link.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(id=data['user_id']).first()
        if not user:
            return Response({'detail': 'User not found.'}, status=status.HTTP_400_BAD_REQUEST)

        # Verify the token was generated against the current password hash.
        # If the password has already been reset, this check fails and reuse is blocked.
        if user.password[:16] != data.get('pw_hash', ''):
            return Response({'detail': 'Reset link has already been used.'}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(serializer.validated_data['password'])
        user.force_password_change = False
        user.save(update_fields=['password', 'force_password_change'])

        log_action(
            user=user,
            action_type=PASSWORD_CHANGED,
            entity_type='User',
            entity_id=user.id,
        )
        return Response({'detail': 'Password updated successfully.'})


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        return Response({
            'id': str(user.id),
            'name': user.name,
            'email': user.email,
            'role': user.role,
            'um_access_granted': user.um_access_granted,
            'force_password_change': user.force_password_change,
        })


class FirstLoginSetPasswordView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    def post(self, request):
        serializer = SetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            data = signing.loads(
                serializer.validated_data['token'],
                salt='user-invite',
                max_age=60 * 60 * 48,  # 48 hours
            )
        except signing.SignatureExpired:
            return Response({'detail': 'Invitation link has expired.'}, status=status.HTTP_400_BAD_REQUEST)
        except signing.BadSignature:
            return Response({'detail': 'Invalid invitation link.'}, status=status.HTTP_400_BAD_REQUEST)

        submitted_token = serializer.validated_data['token']
        user = User.objects.filter(
            id=data['user_id'],
            is_active=False,
            invite_token=submitted_token,
        ).first()
        if not user:
            return Response(
                {'detail': 'This invitation link is invalid or has been revoked.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(serializer.validated_data['password'])
        user.is_active = True
        user.force_password_change = False
        user.invite_token = None
        user.save(update_fields=['password', 'is_active', 'force_password_change', 'invite_token'])

        log_action(
            user=user,
            action_type=PASSWORD_CHANGED,
            entity_type='User',
            entity_id=user.id,
            data_snapshot={'event': 'first_login_set_password'},
        )
        return Response({'detail': 'Password set. You can now log in.'})


def _send_password_reset_email(email, reset_url):
    from django.core.mail import send_mail
    from django.conf import settings
    send_mail(
        subject='Reset your Inventory password',
        message=(
            f'You requested a password reset for your Inventory account.\n\n'
            f'Click the link below to set a new password (valid for 48 hours):\n\n'
            f'{reset_url}\n\n'
            f'If you did not request this, ignore this email — your password will not change.'
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[email],
        fail_silently=False,
    )
