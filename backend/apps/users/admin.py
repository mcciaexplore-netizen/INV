from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ('email', 'name', 'role', 'is_active', 'um_access_granted', 'created_at')
    list_filter = ('role', 'is_active')
    search_fields = ('email', 'name', 'mobile')
    ordering = ('-created_at',)
    readonly_fields = ('id', 'created_at', 'last_login')

    fieldsets = (
        (None, {'fields': ('id', 'email', 'password')}),
        ('Personal', {'fields': ('name', 'mobile')}),
        ('Permissions', {'fields': ('role', 'is_active', 'um_access_granted', 'force_password_change')}),
        ('Dates', {'fields': ('created_at', 'last_login')}),
    )

    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('email', 'name', 'role', 'password1', 'password2'),
        }),
    )

    # BaseUserAdmin expects these fields
    filter_horizontal = ()
