from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from ..models import Item
from ..serializers import ItemSerializer


class CurrentStockView(APIView):
    """All active items with current_balance annotation. Accessible by all roles."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Item.objects.annotate_balance().filter(is_active=True)

        search = request.query_params.get('search')
        category = request.query_params.get('category')

        if search:
            qs = qs.filter(name__icontains=search)
        if category:
            qs = qs.filter(category=category)

        qs = qs.order_by('name')

        # ?all=true bypasses pagination — used when the full list is needed
        if request.query_params.get('all') == 'true':
            return Response(ItemSerializer(qs, many=True).data)

        paginator = PageNumberPagination()
        paginator.page_size = 50
        page = paginator.paginate_queryset(qs, request)
        if page is not None:
            return paginator.get_paginated_response(ItemSerializer(page, many=True).data)
        return Response(ItemSerializer(qs, many=True).data)
