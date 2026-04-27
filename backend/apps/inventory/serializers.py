from decimal import Decimal

from rest_framework import serializers

from .models import Item, StockTransaction, Supplier

VALID_UNITS = {'kg', 'litre', 'metre', 'piece', 'box', 'number'}


class ItemSerializer(serializers.ModelSerializer):
    current_balance = serializers.DecimalField(
        max_digits=10, decimal_places=3, read_only=True, default=Decimal('0')
    )

    class Meta:
        model = Item
        fields = (
            'id', 'name', 'item_code', 'category', 'unit',
            'reorder_level', 'is_active', 'current_balance', 'created_at',
        )
        read_only_fields = ('id', 'created_at', 'current_balance')

    def validate_unit(self, value):
        # Allow predefined units or any custom string up to 20 chars
        if len(value) > 20:
            raise serializers.ValidationError('Unit must be 20 characters or fewer.')
        return value

    def validate_reorder_level(self, value):
        if value < 0:
            raise serializers.ValidationError('Reorder level must be 0 or greater.')
        return value


class SupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Supplier
        fields = ('id', 'name', 'contact_person', 'phone', 'address', 'is_active', 'created_at')
        read_only_fields = ('id', 'created_at')


class StockTransactionSerializer(serializers.ModelSerializer):
    item_name = serializers.CharField(source='item.name', read_only=True)
    item_unit = serializers.CharField(source='item.unit', read_only=True)
    supplier_name = serializers.CharField(source='supplier.name', read_only=True, allow_null=True)
    user_name = serializers.CharField(source='user.name', read_only=True)

    class Meta:
        model = StockTransaction
        fields = (
            'id', 'item', 'item_name', 'item_unit', 'user', 'user_name',
            'type', 'purpose', 'quantity', 'supplier', 'supplier_name',
            'challan_ref', 'customer_name', 'wastage_reason',
            'transaction_date', 'created_at', 'is_deleted',
        )
        read_only_fields = ('id', 'created_at', 'is_deleted', 'user')

    def validate(self, data):
        if data.get('quantity', 0) <= 0:
            raise serializers.ValidationError({'quantity': 'Must be greater than zero.'})

        if data.get('purpose') == 'wastage' and not data.get('wastage_reason'):
            raise serializers.ValidationError(
                {'wastage_reason': 'Required when purpose is wastage.'}
            )

        if data.get('type') == 'inward' and not data.get('supplier'):
            raise serializers.ValidationError(
                {'supplier': 'Required for inward stock entries.'}
            )

        if data.get('type') == 'outward' and not data.get('purpose'):
            raise serializers.ValidationError(
                {'purpose': 'Required for outward stock entries.'}
            )

        return data
