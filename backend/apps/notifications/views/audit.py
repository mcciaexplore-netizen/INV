import datetime

from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.users.permissions import IsOwner
from ..models import AuditLog
from ..serializers import AuditLogSerializer


class AuditLogViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = AuditLogSerializer

    def get_permissions(self):
        if self.action == 'mine':
            return [IsAuthenticated()]
        return [IsOwner()]

    def get_queryset(self):
        qs = AuditLog.objects.select_related('user').all()

        user_id = self.request.query_params.get('user_id')
        action_type = self.request.query_params.get('action_type')
        date_from = self.request.query_params.get('date_from')
        date_to = self.request.query_params.get('date_to')

        if user_id:
            qs = qs.filter(user__id=user_id)
        if action_type:
            qs = qs.filter(action_type=action_type)
        if date_from:
            try:
                datetime.date.fromisoformat(date_from)
            except ValueError:
                raise DRFValidationError({'date_from': 'Invalid date format. Use YYYY-MM-DD.'})
            qs = qs.filter(created_at__date__gte=date_from)
        if date_to:
            try:
                datetime.date.fromisoformat(date_to)
            except ValueError:
                raise DRFValidationError({'date_to': 'Invalid date format. Use YYYY-MM-DD.'})
            qs = qs.filter(created_at__date__lte=date_to)

        return qs

    @action(detail=False, methods=['get'], url_path='mine', permission_classes=[IsAuthenticated])
    def mine(self, request):
        qs = AuditLog.objects.filter(user=request.user).select_related('user')
        page = self.paginate_queryset(qs)
        if page is not None:
            return self.get_paginated_response(AuditLogSerializer(page, many=True).data)
        return Response(AuditLogSerializer(qs, many=True).data)

    # Block all write operations at the viewset level
    def create(self, *args, **kwargs):
        from rest_framework.exceptions import MethodNotAllowed
        raise MethodNotAllowed('POST')

    def update(self, *args, **kwargs):
        from rest_framework.exceptions import MethodNotAllowed
        raise MethodNotAllowed('PUT')

    def partial_update(self, *args, **kwargs):
        from rest_framework.exceptions import MethodNotAllowed
        raise MethodNotAllowed('PATCH')

    def destroy(self, *args, **kwargs):
        from rest_framework.exceptions import MethodNotAllowed
        raise MethodNotAllowed('DELETE')
