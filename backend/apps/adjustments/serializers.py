from rest_framework import serializers

from apps.inventory.serializers import ItemSerializer
from apps.users.serializers import UserSerializer
from .models import StockAdjustment


class StockAdjustmentSerializer(serializers.ModelSerializer):
    item_name = serializers.CharField(source='item.name', read_only=True)
    item_unit = serializers.CharField(source='item.unit', read_only=True)
    flagged_by_name = serializers.CharField(source='flagged_by.name', read_only=True)
    reviewed_by_name = serializers.CharField(source='reviewed_by.name', read_only=True, allow_null=True)

    class Meta:
        model = StockAdjustment
        fields = (
            'id', 'item', 'item_name', 'item_unit',
            'flagged_by', 'flagged_by_name',
            'system_balance', 'physical_count', 'reason',
            'status', 'reviewed_by', 'reviewed_by_name', 'reviewed_at', 'flagged_at',
        )
        read_only_fields = ('id', 'flagged_by', 'system_balance', 'status', 'reviewed_by', 'reviewed_at', 'flagged_at')

    def validate_physical_count(self, value):
        if value < 0:
            raise serializers.ValidationError('Physical count cannot be negative.')
        return value
