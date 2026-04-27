from django.urls import path

from .views import BusinessLogoView, BusinessView

urlpatterns = [
    path('', BusinessView.as_view(), name='business'),
    path('logo/', BusinessLogoView.as_view(), name='business-logo'),
]
