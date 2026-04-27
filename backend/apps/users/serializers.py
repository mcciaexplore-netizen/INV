from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    has_activity = serializers.SerializerMethodField()
    invite_token = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ('id', 'name', 'email', 'mobile', 'role', 'um_access_granted', 'is_active', 'has_activity', 'invite_token', 'created_at')
        read_only_fields = ('id', 'created_at')

    def get_has_activity(self, obj):
        from django.db.models import Q
        from apps.inventory.models import StockTransaction
        from apps.adjustments.models import StockAdjustment
        from apps.requisitions.models import MaterialRequisition
        return (
            StockTransaction.objects.filter(user=obj).exists()
            or StockAdjustment.objects.filter(Q(flagged_by=obj) | Q(reviewed_by=obj)).exists()
            or MaterialRequisition.objects.filter(Q(raised_by=obj) | Q(fulfilled_by=obj)).exists()
        )

    def get_invite_token(self, obj):
        # Only expose the token for accounts that haven't been set up yet
        if not obj.is_active and obj.invite_token:
            return obj.invite_token
        return None


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField(help_text='Email address or mobile number')
    password = serializers.CharField(write_only=True)


class SetPasswordSerializer(serializers.Serializer):
    token = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate_password(self, value):
        validate_password(value)
        return value


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    token = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate_password(self, value):
        validate_password(value)
        return value


class InviteUserSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=255)
    email = serializers.EmailField()
    role = serializers.ChoiceField(choices=['staff', 'supervisor'])

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError('A user with this email already exists.')
        return value
