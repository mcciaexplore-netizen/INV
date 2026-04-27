from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('apps.users.urls.auth')),
    path('api/users/', include('apps.users.urls.users')),
    path('api/business/', include('apps.core.urls')),
    path('api/items/', include('apps.inventory.urls.items')),
    path('api/suppliers/', include('apps.inventory.urls.suppliers')),
    path('api/transactions/', include('apps.inventory.urls.transactions')),
    path('api/stock/', include('apps.inventory.urls.stock')),
    path('api/requisitions/', include('apps.requisitions.urls')),
    path('api/adjustments/', include('apps.adjustments.urls')),
    path('api/notifications/', include('apps.notifications.urls.notifications')),
    path('api/audit-log/', include('apps.notifications.urls.audit')),
    path('api/dashboard/', include('apps.dashboard.urls')),
]
