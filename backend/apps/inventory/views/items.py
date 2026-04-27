from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ViewSet

from apps.notifications.constants import ITEM_CREATED, ITEM_DELETED, ITEM_UPDATED
from apps.notifications.services import log_action
from apps.users.permissions import IsOwner
from ..models import Item
from ..serializers import ItemSerializer


class ItemViewSet(ViewSet):
    def get_permissions(self):
        if self.action == 'list':
            return [IsAuthenticated()]
        return [IsOwner()]

    def list(self, request):
        qs = Item.objects.annotate_balance().filter(is_active=True)

        # Search support
        search = request.query_params.get('search')
        category = request.query_params.get('category')
        if search:
            qs = qs.filter(name__icontains=search)
        if category:
            qs = qs.filter(category=category)

        qs = qs.order_by('name')

        # ?all=true bypasses pagination — used by dropdowns (StockIn, StockOut, etc.)
        if request.query_params.get('all') == 'true':
            return Response(ItemSerializer(qs, many=True).data)

        paginator = PageNumberPagination()
        paginator.page_size = 50
        page = paginator.paginate_queryset(qs, request)
        if page is not None:
            return paginator.get_paginated_response(ItemSerializer(page, many=True).data)
        return Response(ItemSerializer(qs, many=True).data)

    def create(self, request):
        serializer = ItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = serializer.save()
        log_action(
            user=request.user,
            action_type=ITEM_CREATED,
            entity_type='Item',
            entity_id=item.id,
            data_snapshot={'name': item.name},
        )
        return Response(ItemSerializer(item).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, pk=None):
        try:
            item = Item.objects.get(pk=pk)
        except Item.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = ItemSerializer(item, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        item = serializer.save()
        log_action(
            user=request.user,
            action_type=ITEM_UPDATED,
            entity_type='Item',
            entity_id=item.id,
            data_snapshot={'name': item.name},
        )
        return Response(ItemSerializer(Item.objects.annotate_balance().get(pk=item.pk)).data)

    def destroy(self, request, pk=None):
        try:
            item = Item.objects.get(pk=pk)
        except Item.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        item.is_active = False
        item.save(update_fields=['is_active'])
        log_action(
            user=request.user,
            action_type=ITEM_DELETED,
            entity_type='Item',
            entity_id=item.id,
            data_snapshot={'name': item.name},
        )
        return Response(status=status.HTTP_204_NO_CONTENT)
