from rest_framework.routers import DefaultRouter

from ..views.transactions import StockTransactionViewSet

router = DefaultRouter()
router.register(r'', StockTransactionViewSet, basename='transactions')

urlpatterns = router.urls
