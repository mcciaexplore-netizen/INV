from django.contrib import admin

from .models import Item, StockTransaction, Supplier


@admin.register(Item)
class ItemAdmin(admin.ModelAdmin):
    list_display = ('name', 'item_code', 'category', 'unit', 'reorder_level', 'is_active')
    list_filter = ('category', 'is_active')
    search_fields = ('name', 'item_code')
    readonly_fields = ('id', 'created_at')


@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display = ('name', 'contact_person', 'phone', 'is_active')
    list_filter = ('is_active',)
    search_fields = ('name', 'contact_person')
    readonly_fields = ('id', 'created_at')


@admin.register(StockTransaction)
class StockTransactionAdmin(admin.ModelAdmin):
    list_display = ('item', 'type', 'quantity', 'user', 'transaction_date', 'is_deleted')
    list_filter = ('type', 'is_deleted')
    search_fields = ('item__name', 'challan_ref')
    readonly_fields = ('id', 'created_at')
