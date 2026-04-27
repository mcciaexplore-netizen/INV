from django.conf import settings
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.notifications.constants import BUSINESS_UPDATED
from apps.notifications.services import log_action
from apps.users.permissions import IsOwner
from .models import Business
from .serializers import BusinessSerializer


class BusinessView(APIView):
    def get_permissions(self):
        if self.request.method == 'GET':
            return [IsAuthenticated()]
        return [IsOwner()]

    def _get_business(self):
        business = Business.objects.first()
        if not business:
            from rest_framework.exceptions import NotFound
            raise NotFound('Business record not found. Ensure the database is seeded.')
        return business

    def get(self, request):
        business = self._get_business()
        return Response(BusinessSerializer(business).data)

    def patch(self, request):
        business = self._get_business()
        serializer = BusinessSerializer(business, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        business = serializer.save()
        log_action(
            user=request.user,
            action_type=BUSINESS_UPDATED,
            entity_type='Business',
            entity_id=business.id,
        )
        return Response(BusinessSerializer(business).data)


class BusinessLogoView(APIView):
    permission_classes = [IsOwner]

    def post(self, request):
        if 'logo' not in request.FILES:
            return Response({'detail': 'No logo file provided.'}, status=status.HTTP_400_BAD_REQUEST)

        logo_file = request.FILES['logo']

        # Validate file type
        allowed_types = {'image/jpeg', 'image/png', 'image/webp'}
        if logo_file.content_type not in allowed_types:
            return Response(
                {'detail': 'Logo must be a JPEG, PNG, or WebP image.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            from supabase import create_client
            supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_KEY)

            business = Business.objects.first()
            file_ext = logo_file.name.rsplit('.', 1)[-1].lower()
            path = f"{business.id}/logo.{file_ext}"

            supabase.storage.from_('logos').upload(
                path,
                logo_file.read(),
                {'content-type': logo_file.content_type, 'upsert': True},
            )

            logo_url = supabase.storage.from_('logos').get_public_url(path)
            business.logo_url = logo_url
            business.save(update_fields=['logo_url'])

            return Response({'logo_url': logo_url})
        except Exception:
            import logging
            logging.getLogger(__name__).exception('Logo upload failed')
            return Response(
                {'detail': 'Logo upload failed. Please try again.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
