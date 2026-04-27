from rest_framework import serializers

from .models import MaterialRequisition


class MaterialRequisitionSerializer(serializers.ModelSerializer):
    item_name = serializers.CharField(source='item.name', read_only=True)
    item_unit = serializers.CharField(source='item.unit', read_only=True)
    raised_by_name = serializers.CharField(source='raised_by.name', read_only=True)
    fulfilled_by_name = serializers.CharField(source='fulfilled_by.name', read_only=True, allow_null=True)

    class Meta:
        model = MaterialRequisition
        fields = (
            'id', 'item', 'item_name', 'item_unit',
            'raised_by', 'raised_by_name',
            'fulfilled_by', 'fulfilled_by_name',
            'quantity_requested', 'status',
            'raised_at', 'fulfilled_at',
        )
        read_only_fields = ('id', 'raised_by', 'fulfilled_by', 'status', 'raised_at', 'fulfilled_at')
