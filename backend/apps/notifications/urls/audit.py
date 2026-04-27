from rest_framework.routers import DefaultRouter

from ..views.audit import AuditLogViewSet

router = DefaultRouter()
router.register(r'', AuditLogViewSet, basename='audit-log')

urlpatterns = router.urls
