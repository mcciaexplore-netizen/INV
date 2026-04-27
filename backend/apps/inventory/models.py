import uuid
from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Case, DecimalField, Sum, Value, When
from django.db.models.functions import Coalesce


class ItemQuerySet(models.QuerySet):
    def annotate_balance(self):
        return self.annotate(
            current_balance=Coalesce(
                Sum(
                    Case(
                        When(
                            stocktransaction__is_deleted=False,
                            stocktransaction__type__in=['inward', 'fg_inward'],
                            then='stocktransaction__quantity',
                        ),
                        When(
                            stocktransaction__is_deleted=False,
                            stocktransaction__type__in=['outward', 'dispatch'],
                            then=Value(Decimal('0')) - models.F('stocktransaction__quantity'),
                        ),
                        default=Value(Decimal('0')),
                        output_field=DecimalField(max_digits=10, decimal_places=3),
                    )
                ),
                Value(Decimal('0')),
                output_field=DecimalField(max_digits=10, decimal_places=3),
            )
        )


class ItemManager(models.Manager):
    def get_queryset(self):
        return ItemQuerySet(self.model, using=self._db)

    def annotate_balance(self):
        return self.get_queryset().annotate_balance()


class Item(models.Model):
    CATEGORY_RAW_MATERIAL = 'raw_material'
    CATEGORY_FINISHED_GOOD = 'finished_good'
    CATEGORY_CONSUMABLE = 'consumable'

    CATEGORY_CHOICES = [
        (CATEGORY_RAW_MATERIAL, 'Raw Material'),
        (CATEGORY_FINISHED_GOOD, 'Finished Good'),
        (CATEGORY_CONSUMABLE, 'Consumable'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255, unique=True)
    item_code = models.CharField(max_length=50, blank=True, null=True, unique=True)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    unit = models.CharField(max_length=20)
    reorder_level = models.DecimalField(
        max_digits=10,
        decimal_places=3,
        validators=[MinValueValidator(Decimal('0'))],
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = ItemManager()

    def __str__(self):
        return self.name


class Supplier(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255)
    contact_person = models.CharField(max_length=255, blank=True, null=True)
    phone = models.CharField(max_length=50, blank=True, null=True)
    address = models.TextField(blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name


class StockTransaction(models.Model):
    TYPE_INWARD = 'inward'
    TYPE_OUTWARD = 'outward'
    TYPE_FG_INWARD = 'fg_inward'
    TYPE_DISPATCH = 'dispatch'

    TRANSACTION_TYPE_CHOICES = [
        (TYPE_INWARD, 'Inward'),
        (TYPE_OUTWARD, 'Outward'),
        (TYPE_FG_INWARD, 'Finished Goods Inward'),
        (TYPE_DISPATCH, 'Dispatch'),
    ]

    PURPOSE_PRODUCTION_ISSUE = 'production_issue'
    PURPOSE_WASTAGE = 'wastage'
    PURPOSE_DISPATCH = 'dispatch_to_customer'
    PURPOSE_OTHER = 'other'

    PURPOSE_CHOICES = [
        (PURPOSE_PRODUCTION_ISSUE, 'Production Issue'),
        (PURPOSE_WASTAGE, 'Wastage'),
        (PURPOSE_DISPATCH, 'Dispatch to Customer'),
        (PURPOSE_OTHER, 'Other'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    item = models.ForeignKey(Item, on_delete=models.PROTECT)
    user = models.ForeignKey('users.User', on_delete=models.SET_NULL, null=True, blank=True)
    type = models.CharField(max_length=20, choices=TRANSACTION_TYPE_CHOICES)
    purpose = models.CharField(max_length=30, choices=PURPOSE_CHOICES, blank=True, null=True)
    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=3,
        validators=[MinValueValidator(Decimal('0.001'))],
    )
    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    challan_ref = models.CharField(max_length=100, blank=True, null=True)
    customer_name = models.CharField(max_length=255, blank=True, null=True)
    wastage_reason = models.TextField(blank=True, null=True)
    transaction_date = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)
    is_deleted = models.BooleanField(default=False)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.get_type_display()} — {self.item.name} × {self.quantity}'
