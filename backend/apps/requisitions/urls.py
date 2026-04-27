from rest_framework.routers import DefaultRouter

from .views import MaterialRequisitionViewSet

router = DefaultRouter()
router.register(r'', MaterialRequisitionViewSet, basename='requisitions')

urlpatterns = router.urls
