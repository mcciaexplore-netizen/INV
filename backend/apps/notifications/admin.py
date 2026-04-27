from django.contrib import admin

from .models import AuditLog, NotificationLog


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ('action_type', 'entity_type', 'user', 'created_at')
    list_filter = ('action_type', 'entity_type')
    readonly_fields = ('id', 'user', 'action_type', 'entity_type', 'entity_id', 'data_snapshot', 'created_at')
    search_fields = ('action_type', 'entity_type')

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(NotificationLog)
class NotificationLogAdmin(admin.ModelAdmin):
    list_display = ('notification_type', 'recipient', 'is_read', 'created_at')
    list_filter = ('notification_type', 'is_read')
    readonly_fields = ('id', 'created_at')
