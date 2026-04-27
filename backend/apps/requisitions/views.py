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

from apps.inventory.models import StockTransaction
from apps.notifications.constants import REQUISITION_CANCELLED, REQUISITION_FULFILLED, REQUISITION_RAISED
from apps.notifications.models import NotificationLog
from apps.notifications.services import log_action
from apps.users.models import User
from apps.users.permissions import IsOwnerOrSupervisor, IsSupervisor, IsStaff
from .models import MaterialRequisition
from .serializers import MaterialRequisitionSerializer


class MaterialRequisitionViewSet(ViewSet):
    def get_permissions(self):
        if self.action == 'create':
            return [IsSupervisor()]
        if self.action == 'fulfil':
            return [IsStaff()]
        if self.action == 'cancel':
            return [IsAuthenticated()]
        return [IsAuthenticated()]

    def list(self, request):
        if request.user.role == 'owner':
            qs = MaterialRequisition.objects.all()
        elif request.user.role == 'supervisor':
            qs = MaterialRequisition.objects.filter(raised_by=request.user)
        else:
            # Staff see all pending requisitions (to fulfil them)
            qs = MaterialRequisition.objects.filter(status='pending')

        # Optional filters
        status_filter = request.query_params.get('status')
        item_category = request.query_params.get('item_category')
        if status_filter:
            qs = qs.filter(status=status_filter)
        if item_category:
            qs = qs.filter(item__category=item_category)

        qs = qs.select_related('item', 'raised_by', 'fulfilled_by').order_by('-raised_at')

        paginator = PageNumberPagination()
        paginator.page_size = 50
        page = paginator.paginate_queryset(qs, request)
        if page is not None:
            return paginator.get_paginated_response(MaterialRequisitionSerializer(page, many=True).data)
        return Response(MaterialRequisitionSerializer(qs, many=True).data)

    @db_transaction.atomic
    def create(self, request):
        serializer = MaterialRequisitionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Only raw materials may be requisitioned
        item = serializer.validated_data['item']
        if item.category != 'raw_material':
            from rest_framework.exceptions import ValidationError as DRFValidationError
            raise DRFValidationError({'item': 'Only raw material items can be requisitioned.'})

        requisition = MaterialRequisition.objects.create(
            item=serializer.validated_data['item'],
            raised_by=request.user,
            quantity_requested=serializer.validated_data['quantity_requested'],
        )

        # Notify all active staff
        staff_users = User.objects.filter(role='staff', is_active=True)
        NotificationLog.objects.bulk_create([
            NotificationLog(
                recipient=staff,
                notification_type='requisition_raised',
                message=(
                    f'Material requested: {requisition.item.name}, '
                    f'{requisition.quantity_requested} {requisition.item.unit}'
                ),
            )
            for staff in staff_users
        ])

        log_action(
            user=request.user,
            action_type=REQUISITION_RAISED,
            entity_type='MaterialRequisition',
            entity_id=requisition.id,
            data_snapshot={
                'item': str(requisition.item_id),
                'item_name': requisition.item.name,
                'quantity': str(requisition.quantity_requested),
            },
        )
        return Response(MaterialRequisitionSerializer(requisition).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['patch'])
    @db_transaction.atomic
    def fulfil(self, request, pk=None):
        from apps.inventory.models import Item
        from apps.notifications.tasks import check_low_stock
        from rest_framework.exceptions import ValidationError as DRFValidationError

        requisition = get_object_or_404(MaterialRequisition, pk=pk, status='pending')

        # Lock the item row and verify sufficient stock before issuing
        Item.objects.select_for_update().get(pk=requisition.item_id)
        annotated = Item.objects.annotate_balance().get(pk=requisition.item_id)
        if annotated.current_balance < requisition.quantity_requested:
            raise DRFValidationError({
                'detail': (
                    f'Insufficient stock to fulfil this requisition. '
                    f'Current balance: {annotated.current_balance} {requisition.item.unit}, '
                    f'requested: {requisition.quantity_requested} {requisition.item.unit}.'
                )
            })

        # Create linked outward transaction
        StockTransaction.objects.create(
            item=requisition.item,
            user=request.user,
            type='outward',
            purpose='production_issue',
            quantity=requisition.quantity_requested,
            transaction_date=date.today(),
        )

        requisition.fulfilled_by = request.user
        requisition.fulfilled_at = now()
        requisition.status = 'fulfilled'
        requisition.save()

        # Notify the supervisor who raised it
        NotificationLog.objects.create(
            recipient=requisition.raised_by,
            notification_type='requisition_fulfilled',
            message=(
                f'Your requisition for {requisition.item.name} '
                f'({requisition.quantity_requested} {requisition.item.unit}) has been fulfilled.'
            ),
        )

        log_action(
            user=request.user,
            action_type=REQUISITION_FULFILLED,
            entity_type='MaterialRequisition',
            entity_id=requisition.id,
        )

        # Trigger low-stock alert check now that balance has decreased
        check_low_stock.delay(str(requisition.item_id))

        return Response({'status': 'fulfilled'})

    @action(detail=True, methods=['patch'])
    @db_transaction.atomic
    def cancel(self, request, pk=None):
        requisition = get_object_or_404(MaterialRequisition, pk=pk, status='pending')

        # Only the supervisor who raised it, or the owner, can cancel
        if request.user.role not in ('owner',) and requisition.raised_by != request.user:
            return Response({'detail': 'Not authorised to cancel this requisition.'}, status=status.HTTP_403_FORBIDDEN)

        requisition.status = 'cancelled'
        requisition.save(update_fields=['status'])

        log_action(
            user=request.user,
            action_type=REQUISITION_CANCELLED,
            entity_type='MaterialRequisition',
            entity_id=requisition.id,
        )
        return Response({'status': 'cancelled'})
