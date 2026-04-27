from datetime import date

from django.db import transaction as db_transaction
from django.shortcuts import get_object_or_404
from django.utils.timezone import now
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ViewSet

from apps.inventory.models import Item, StockTransaction
from apps.notifications.constants import ADJUSTMENT_APPROVED, ADJUSTMENT_FLAGGED, ADJUSTMENT_REJECTED
from apps.notifications.services import log_action
from apps.notifications.tasks import check_low_stock
from apps.users.permissions import IsOwner, IsStaff
from .models import StockAdjustment
from .serializers import StockAdjustmentSerializer


class StockAdjustmentViewSet(ViewSet):
    def get_permissions(self):
        if self.action == 'create':
            return [IsStaff()]
        if self.action in ('approve', 'reject'):
            return [IsOwner()]
        return [IsAuthenticated()]

    def list(self, request):
        if request.user.role == 'owner':
            qs = StockAdjustment.objects.all()
        else:
            qs = StockAdjustment.objects.filter(flagged_by=request.user)
        qs = qs.select_related('item', 'flagged_by', 'reviewed_by').order_by('-flagged_at')

        paginator = PageNumberPagination()
        paginator.page_size = 50
        page = paginator.paginate_queryset(qs, request)
        if page is not None:
            return paginator.get_paginated_response(StockAdjustmentSerializer(page, many=True).data)
        return Response(StockAdjustmentSerializer(qs, many=True).data)

    @db_transaction.atomic
    def create(self, request):
        serializer = StockAdjustmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        item = get_object_or_404(Item, pk=serializer.validated_data['item'].id, is_active=True)
        # Capture system balance at time of flagging
        annotated = Item.objects.annotate_balance().get(pk=item.pk)
        system_balance = annotated.current_balance

        adjustment = StockAdjustment.objects.create(
            item=item,
            flagged_by=request.user,
            system_balance=system_balance,
            physical_count=serializer.validated_data['physical_count'],
            reason=serializer.validated_data['reason'],
        )

        log_action(
            user=request.user,
            action_type=ADJUSTMENT_FLAGGED,
            entity_type='StockAdjustment',
            entity_id=adjustment.id,
            data_snapshot={
                'item': str(item.id),
                'item_name': item.name,
                'system_balance': str(system_balance),
                'physical_count': str(adjustment.physical_count),
            },
        )
        return Response(StockAdjustmentSerializer(adjustment).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['patch'])
    @db_transaction.atomic
    def approve(self, request, pk=None):
        # select_for_update prevents two concurrent approve requests from both succeeding
        adjustment = get_object_or_404(
            StockAdjustment.objects.select_for_update(), pk=pk, status='pending'
        )
        difference = adjustment.physical_count - adjustment.system_balance

        if difference != 0:
            tx_type = 'inward' if difference > 0 else 'outward'
            StockTransaction.objects.create(
                item=adjustment.item,
                user=request.user,
                type=tx_type,
                purpose='other',
                quantity=abs(difference),
                transaction_date=date.today(),
            )

        adjustment.status = 'approved'
        adjustment.reviewed_by = request.user
        adjustment.reviewed_at = now()
        adjustment.save()

        log_action(
            user=request.user,
            action_type=ADJUSTMENT_APPROVED,
            entity_type='StockAdjustment',
            entity_id=adjustment.id,
            data_snapshot={'difference': str(difference)},
        )
        check_low_stock.delay(str(adjustment.item_id))
        return Response({'status': 'approved'})

    @action(detail=True, methods=['patch'])
    @db_transaction.atomic
    def reject(self, request, pk=None):
        adjustment = get_object_or_404(
            StockAdjustment.objects.select_for_update(), pk=pk, status='pending'
        )
        adjustment.status = 'rejected'
        adjustment.reviewed_by = request.user
        adjustment.reviewed_at = now()
        adjustment.save()

        log_action(
            user=request.user,
            action_type=ADJUSTMENT_REJECTED,
            entity_type='StockAdjustment',
            entity_id=adjustment.id,
        )
        return Response({'status': 'rejected'})
