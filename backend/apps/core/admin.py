from django.contrib import admin

from .models import Business


@admin.register(Business)
class BusinessAdmin(admin.ModelAdmin):
    list_display = ('company_name', 'gstin', 'wizard_completed', 'created_at')
    readonly_fields = ('id', 'created_at')
