from rest_framework.routers import DefaultRouter

from ..views.notifications import NotificationLogViewSet

router = DefaultRouter()
router.register(r'', NotificationLogViewSet, basename='notifications')

urlpatterns = router.urls
