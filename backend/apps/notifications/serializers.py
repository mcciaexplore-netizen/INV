from rest_framework import serializers

from apps.users.serializers import UserSerializer
from .models import AuditLog, NotificationLog


class AuditLogSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = AuditLog
        fields = ('id', 'user', 'action_type', 'entity_type', 'entity_id', 'data_snapshot', 'created_at')
        read_only_fields = fields


class NotificationLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationLog
        fields = ('id', 'notification_type', 'message', 'is_read', 'created_at')
        read_only_fields = ('id', 'notification_type', 'message', 'created_at')
