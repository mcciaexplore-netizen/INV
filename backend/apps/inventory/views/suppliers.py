from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ViewSet

from apps.notifications.constants import SUPPLIER_CREATED, SUPPLIER_DELETED, SUPPLIER_UPDATED
from apps.notifications.services import log_action
from apps.users.permissions import IsOwner
from ..models import Supplier
from ..serializers import SupplierSerializer


class SupplierViewSet(ViewSet):
    def get_permissions(self):
        if self.action == 'list':
            return [IsAuthenticated()]
        return [IsOwner()]

    def list(self, request):
        qs = Supplier.objects.filter(is_active=True).order_by('name')
        return Response(SupplierSerializer(qs, many=True).data)

    def create(self, request):
        serializer = SupplierSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        supplier = serializer.save()
        log_action(
            user=request.user,
            action_type=SUPPLIER_CREATED,
            entity_type='Supplier',
            entity_id=supplier.id,
            data_snapshot={'name': supplier.name},
        )
        return Response(SupplierSerializer(supplier).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, pk=None):
        try:
            supplier = Supplier.objects.get(pk=pk)
        except Supplier.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = SupplierSerializer(supplier, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        supplier = serializer.save()
        log_action(
            user=request.user,
            action_type=SUPPLIER_UPDATED,
            entity_type='Supplier',
            entity_id=supplier.id,
        )
        return Response(SupplierSerializer(supplier).data)

    def destroy(self, request, pk=None):
        try:
            supplier = Supplier.objects.get(pk=pk)
        except Supplier.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        supplier.is_active = False
        supplier.save(update_fields=['is_active'])
        log_action(
            user=request.user,
            action_type=SUPPLIER_DELETED,
            entity_type='Supplier',
            entity_id=supplier.id,
        )
        return Response(status=status.HTTP_204_NO_CONTENT)
