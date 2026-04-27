import datetime

from django.db import transaction as db_transaction
from rest_framework import status
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ViewSet

from apps.notifications.constants import DISPATCH, ENTRY_DELETED, FG_INWARD, STOCK_INWARD, STOCK_OUTWARD
from apps.notifications.services import log_action
from apps.users.permissions import IsOwner, IsOwnerOrStaff
from ..models import StockTransaction
from ..serializers import StockTransactionSerializer

ACTION_TYPE_MAP = {
    'inward': STOCK_INWARD,
    'outward': STOCK_OUTWARD,
    'fg_inward': FG_INWARD,
    'dispatch': DISPATCH,
}


class StockTransactionViewSet(ViewSet):
    def get_permissions(self):
        if self.action == 'create':
            return [IsOwnerOrStaff()]
        if self.action == 'destroy':
            return [IsOwner()]
        return [IsAuthenticated()]

    def list(self, request):
        qs = StockTransaction.objects.filter(is_deleted=False).select_related('item', 'user', 'supplier')

        # Staff and supervisors see only their own entries
        if request.user.role not in ('owner',):
            qs = qs.filter(user=request.user)

        # Filter params
        item_id = request.query_params.get('item_id')
        tx_type = request.query_params.get('type')
        search = request.query_params.get('search')
        date_from = request.query_params.get('date_from')
        date_to = request.query_params.get('date_to')

        if item_id:
            qs = qs.filter(item__id=item_id)
        if tx_type:
            qs = qs.filter(type=tx_type)
        if search:
            qs = qs.filter(item__name__icontains=search)
        if date_from:
            try:
                datetime.date.fromisoformat(date_from)
            except ValueError:
                raise DRFValidationError({'date_from': 'Invalid date format. Use YYYY-MM-DD.'})
            qs = qs.filter(transaction_date__gte=date_from)
        if date_to:
            try:
                datetime.date.fromisoformat(date_to)
            except ValueError:
                raise DRFValidationError({'date_to': 'Invalid date format. Use YYYY-MM-DD.'})
            qs = qs.filter(transaction_date__lte=date_to)

        page = self.paginate_queryset(qs)
        if page is not None:
            return self.get_paginated_response(StockTransactionSerializer(page, many=True).data)
        return Response(StockTransactionSerializer(qs, many=True).data)

    def paginate_queryset(self, queryset):
        # Use the default pagination from the router/request context if available
        request = self.request if hasattr(self, 'request') else None
        if request and hasattr(request, 'accepted_renderer'):
            from rest_framework.pagination import PageNumberPagination
            paginator = PageNumberPagination()
            paginator.page_size = 50
            page = paginator.paginate_queryset(queryset, request)
            self._paginator = paginator
            return page
        return None

    def get_paginated_response(self, data):
        return self._paginator.get_paginated_response(data)

    @db_transaction.atomic
    def create(self, request):
        serializer = StockTransactionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # For outward-type transactions, lock the item row and verify sufficient balance
        # before writing, preventing negative stock under concurrent requests.
        tx_type = serializer.validated_data.get('type')
        if tx_type in ('outward', 'dispatch'):
            item_obj = serializer.validated_data['item']
            # Lock the row so concurrent requests queue behind this one
            Item.objects.select_for_update().get(pk=item_obj.pk)
            # Compute current balance inside the lock
            annotated = Item.objects.annotate_balance().get(pk=item_obj.pk)
            if annotated.current_balance < serializer.validated_data['quantity']:
                from rest_framework.exceptions import ValidationError as DRFValidationError
                raise DRFValidationError({
                    'quantity': (
                        f'Insufficient stock. Current balance: '
                        f'{annotated.current_balance} {item_obj.unit}.'
                    )
                })

        transaction = serializer.save(user=request.user)

        action_type = ACTION_TYPE_MAP.get(transaction.type, transaction.type)
        log_action(
            user=request.user,
            action_type=action_type,
            entity_type='StockTransaction',
            entity_id=transaction.id,
            data_snapshot={
                'item': str(transaction.item_id),
                'item_name': transaction.item.name,
                'quantity': str(transaction.quantity),
                'type': transaction.type,
            },
        )

        # Trigger low-stock check asynchronously (imported here to avoid circular imports)
        from apps.notifications.tasks import check_low_stock
        check_low_stock.delay(str(transaction.item_id))

        return Response(
            StockTransactionSerializer(transaction).data,
            status=status.HTTP_201_CREATED,
        )

    @db_transaction.atomic
    def destroy(self, request, pk=None):
        try:
            transaction = StockTransaction.objects.get(pk=pk, is_deleted=False)
        except StockTransaction.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        transaction.is_deleted = True
        transaction.save(update_fields=['is_deleted'])

        log_action(
            user=request.user,
            action_type=ENTRY_DELETED,
            entity_type='StockTransaction',
            entity_id=transaction.id,
            data_snapshot={
                'item': str(transaction.item_id),
                'quantity': str(transaction.quantity),
                'type': transaction.type,
            },
        )

        from apps.notifications.tasks import check_low_stock
        check_low_stock.delay(str(transaction.item_id))

        return Response(status=status.HTTP_204_NO_CONTENT)
