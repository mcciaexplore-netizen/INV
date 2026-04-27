from decimal import Decimal

from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.adjustments.models import StockAdjustment
from apps.inventory.models import Item, StockTransaction
from apps.inventory.serializers import ItemSerializer, StockTransactionSerializer
from apps.requisitions.models import MaterialRequisition
from apps.users.permissions import IsOwner


class DashboardSummaryView(APIView):
    permission_classes = [IsOwner]

    def get(self, request):
        # Materialize ALL active items with balance in ONE query, then filter in Python.
        # Previously this ran 4 separate annotate_balance() aggregations (2 for below_reorder,
        # 2 for approaching_reorder) — one to evaluate the queryset and a second .count() call
        # each, which Django executes as independent DB queries.
        all_items = list(Item.objects.annotate_balance().filter(is_active=True))

        below_reorder = [
            i for i in all_items
            if i.reorder_level > 0 and i.current_balance < i.reorder_level
        ]
        approaching_reorder = [
            i for i in all_items
            if i.reorder_level > 0
            and i.current_balance >= i.reorder_level
            and i.current_balance < i.reorder_level * Decimal('1.2')
        ]

        pending_adjustments = StockAdjustment.objects.filter(status='pending').count()
        pending_requisitions = MaterialRequisition.objects.filter(status='pending').count()

        recent_transactions = (
            StockTransaction.objects
            .filter(is_deleted=False)
            .select_related('item', 'user', 'supplier')
            .order_by('-created_at')[:10]
        )

        return Response({
            'total_items': len(all_items),
            'items_below_reorder': ItemSerializer(below_reorder, many=True).data,
            'items_below_reorder_count': len(below_reorder),
            'items_approaching_reorder_count': len(approaching_reorder),
            'pending_adjustments': pending_adjustments,
            'pending_requisitions': pending_requisitions,
            'recent_transactions': StockTransactionSerializer(recent_transactions, many=True).data,
        })
