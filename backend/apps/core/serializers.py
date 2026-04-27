from rest_framework import serializers

from .models import Business


class BusinessSerializer(serializers.ModelSerializer):
    class Meta:
        model = Business
        fields = ('id', 'company_name', 'address', 'gstin', 'logo_url', 'wizard_completed', 'created_at')
        read_only_fields = ('id', 'created_at', 'logo_url')

    def validate_gstin(self, value):
        import re
        if value and not re.match(r'^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}Z[A-Z\d]{1}$', value):
            raise serializers.ValidationError(
                'Invalid GSTIN format. Expected: 27ABCDE1234F1Z5 '
                '(2-digit state code + PAN + entity + Z + check digit).'
            )
        return value
