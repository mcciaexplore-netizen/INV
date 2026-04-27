import uuid

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager
from django.db import models


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('Email address is required.')
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('role', 'owner')
        extra_fields.setdefault('is_active', True)
        extra_fields.setdefault('name', 'Admin')
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser):
    ROLE_OWNER = 'owner'
    ROLE_STAFF = 'staff'
    ROLE_SUPERVISOR = 'supervisor'

    ROLE_CHOICES = [
        (ROLE_OWNER, 'Owner'),
        (ROLE_STAFF, 'Staff'),
        (ROLE_SUPERVISOR, 'Supervisor'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255)
    email = models.EmailField(unique=True)
    mobile = models.CharField(max_length=20, blank=True, null=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    um_access_granted = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    force_password_change = models.BooleanField(default=False)
    invite_token = models.TextField(blank=True, null=True)
    deactivated_by_name = models.CharField(max_length=255, blank=True, null=True)
    deactivated_by_role = models.CharField(max_length=20, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['name', 'role']

    # ── Django admin compatibility ─────────────────────────────────────────────
    @property
    def is_staff(self):
        return self.role == self.ROLE_OWNER

    @property
    def is_superuser(self):
        return self.role == self.ROLE_OWNER

    def has_perm(self, perm, obj=None):
        return self.role == self.ROLE_OWNER

    def has_module_perms(self, app_label):
        return self.role == self.ROLE_OWNER

    def __str__(self):
        return f'{self.name} <{self.email}>'
