from django.contrib import admin

from .models import StockAdjustment


@admin.register(StockAdjustment)
class StockAdjustmentAdmin(admin.ModelAdmin):
    list_display = ('item', 'flagged_by', 'system_balance', 'physical_count', 'status')
    list_filter = ('status',)
    readonly_fields = ('id',)
