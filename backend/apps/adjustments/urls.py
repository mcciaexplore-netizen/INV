from rest_framework.routers import DefaultRouter

from .views import StockAdjustmentViewSet

router = DefaultRouter()
router.register(r'', StockAdjustmentViewSet, basename='adjustments')

urlpatterns = router.urls
