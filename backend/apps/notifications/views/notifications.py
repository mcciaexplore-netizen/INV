from rest_framework import status
from rest_framework.decorators import action
from rest_framework.mixins import ListModelMixin
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from ..models import NotificationLog
from ..serializers import NotificationLogSerializer


class NotificationLogViewSet(ListModelMixin, GenericViewSet):
    serializer_class = NotificationLogSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None  # always return the full unread list — never > 50 for an MSME

    def get_queryset(self):
        qs = NotificationLog.objects.filter(recipient=self.request.user).order_by('-created_at')
        if not self.request.query_params.get('all'):
            qs = qs.filter(is_read=False)
        return qs

    @action(detail=True, methods=['patch'], url_path='read')
    def mark_read(self, request, pk=None):
        notif = NotificationLog.objects.filter(pk=pk, recipient=request.user).first()
        if not notif:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        notif.is_read = True
        notif.save(update_fields=['is_read'])
        return Response({'detail': 'Marked as read.'})
