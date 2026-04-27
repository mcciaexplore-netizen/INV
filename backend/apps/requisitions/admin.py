from django.contrib import admin

from .models import MaterialRequisition


@admin.register(MaterialRequisition)
class MaterialRequisitionAdmin(admin.ModelAdmin):
    list_display = ('item', 'quantity_requested', 'raised_by', 'status', 'raised_at')
    list_filter = ('status',)
    readonly_fields = ('id', 'raised_at')
