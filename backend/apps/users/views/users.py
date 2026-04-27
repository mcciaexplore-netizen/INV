from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import signing
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.viewsets import ViewSet

from apps.notifications.constants import (
    UM_ACCESS_GRANTED,
    UM_ACCESS_REVOKED,
    USER_DEACTIVATED,
    USER_REACTIVATED,
    USER_DELETED,
    USER_INVITED,
)
from apps.notifications.services import log_action
from ..permissions import IsOwner, IsOwnerOrUMGrantedSupervisor
from ..serializers import InviteUserSerializer, UserSerializer

User = get_user_model()


class UserViewSet(ViewSet):
    def get_permissions(self):
        if self.action == 'list':
            return [IsOwnerOrUMGrantedSupervisor()]
        if self.action == 'invite':
            return [IsOwnerOrUMGrantedSupervisor()]
        if self.action == 'deactivate':
            return [IsOwnerOrUMGrantedSupervisor()]
        if self.action == 'reactivate':
            return [IsOwnerOrUMGrantedSupervisor()]
        if self.action == 'toggle_um_access':
            return [IsOwner()]
        if self.action == 'reset_password':
            return [IsOwnerOrUMGrantedSupervisor()]
        if self.action == 'destroy':
            return [IsOwnerOrUMGrantedSupervisor()]
        return [IsOwner()]

    def list(self, request):
        from rest_framework.pagination import PageNumberPagination
        qs = User.objects.all()

        search = request.query_params.get('search')
        role = request.query_params.get('role')
        if search:
            qs = qs.filter(name__icontains=search)
        if role:
            qs = qs.filter(role=role)

        qs = qs.order_by('name')

        paginator = PageNumberPagination()
        paginator.page_size = 50
        page = paginator.paginate_queryset(qs, request)
        if page is not None:
            return paginator.get_paginated_response(UserSerializer(page, many=True).data)
        return Response(UserSerializer(qs, many=True).data)

    @action(detail=False, methods=['post'], url_path='invite')
    def invite(self, request):
        # Supervisors with UM access can only invite staff
        if request.user.role == 'supervisor':
            role = request.data.get('role')
            if role != 'staff':
                return Response(
                    {'detail': 'Supervisors with UM access can only invite staff users.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

        serializer = InviteUserSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        temp_password = secrets.token_urlsafe(16)
        user = User.objects.create_user(
            email=serializer.validated_data['email'],
            name=serializer.validated_data['name'],
            role=serializer.validated_data['role'],
            password=temp_password,
            is_active=False,
            force_password_change=True,
        )

        invite_token = signing.dumps({'user_id': str(user.id)}, salt='user-invite')
        user.invite_token = invite_token
        user.save(update_fields=['invite_token'])

        log_action(
            user=request.user,
            action_type=USER_INVITED,
            entity_type='User',
            entity_id=user.id,
            data_snapshot={'email': user.email, 'role': user.role},
        )
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)

    def destroy(self, request, pk=None):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

        if user.role == 'owner':
            return Response({'detail': 'Cannot delete an owner account.'}, status=status.HTTP_400_BAD_REQUEST)

        if user == request.user:
            return Response({'detail': 'Cannot delete your own account.'}, status=status.HTTP_400_BAD_REQUEST)

        # Supervisors with UM access can only delete staff
        if request.user.role == 'supervisor' and user.role != 'staff':
            return Response(
                {'detail': 'You can only delete staff users.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        deleted_snapshot = {'email': user.email, 'role': user.role}
        deleted_id = user.id
        user.delete()
        log_action(
            user=request.user,
            action_type=USER_DELETED,
            entity_type='User',
            entity_id=deleted_id,
            data_snapshot=deleted_snapshot,
        )
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['patch'], url_path='deactivate')
    def deactivate(self, request, pk=None):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

        if user == request.user:
            return Response({'detail': 'Cannot deactivate yourself.'}, status=status.HTTP_400_BAD_REQUEST)

        user.is_active = False
        user.deactivated_by_name = request.user.name
        user.deactivated_by_role = request.user.role
        user.save(update_fields=['is_active', 'deactivated_by_name', 'deactivated_by_role'])

        log_action(
            user=request.user,
            action_type=USER_DEACTIVATED,
            entity_type='User',
            entity_id=user.id,
            data_snapshot={'email': user.email},
        )
        return Response({'detail': 'User deactivated.'})

    @action(detail=True, methods=['patch'], url_path='reactivate')
    def reactivate(self, request, pk=None):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

        if request.user.role == 'supervisor' and user.role != 'staff':
            return Response(
                {'detail': 'You can only reactivate staff users.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        user.is_active = True
        user.deactivated_by_name = None
        user.deactivated_by_role = None
        user.save(update_fields=['is_active', 'deactivated_by_name', 'deactivated_by_role'])

        log_action(
            user=request.user,
            action_type=USER_REACTIVATED,
            entity_type='User',
            entity_id=user.id,
            data_snapshot={'email': user.email},
        )
        return Response({'detail': 'User reactivated.'})

    @action(detail=True, methods=['patch'], url_path='toggle-um-access')
    def toggle_um_access(self, request, pk=None):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

        if user.role != 'supervisor':
            return Response(
                {'detail': 'UM access can only be toggled for supervisors.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.um_access_granted = not user.um_access_granted
        user.save(update_fields=['um_access_granted'])

        action_type = UM_ACCESS_GRANTED if user.um_access_granted else UM_ACCESS_REVOKED
        log_action(
            user=request.user,
            action_type=action_type,
            entity_type='User',
            entity_id=user.id,
        )
        return Response(UserSerializer(user).data)

    @action(detail=True, methods=['patch'], url_path='reset-password')
    def reset_password(self, request, pk=None):
        try:
            target = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

        if target.role == 'owner':
            return Response(
                {'detail': 'Cannot reset the owner password from here.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if request.user.role == 'supervisor' and target.role != 'staff':
            return Response(
                {'detail': 'You can only reset passwords for staff users.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        token = signing.dumps(
            {'user_id': str(target.id), 'pw_hash': target.password[:16]},
            salt='admin-password-reset',
        )
        return Response({'token': token})
