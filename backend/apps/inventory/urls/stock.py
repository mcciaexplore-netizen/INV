from django.urls import path

from ..views.stock import CurrentStockView

urlpatterns = [
    path('current/', CurrentStockView.as_view(), name='current-stock'),
]
