import uuid
from decimal import Decimal

import django.core.validators
import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='Item',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('name', models.CharField(max_length=255, unique=True)),
                ('item_code', models.CharField(blank=True, max_length=50, null=True)),
                ('category', models.CharField(
                    choices=[
                        ('raw_material', 'Raw Material'),
                        ('finished_good', 'Finished Good'),
                        ('consumable', 'Consumable'),
                    ],
                    max_length=20,
                )),
                ('unit', models.CharField(max_length=20)),
                ('reorder_level', models.DecimalField(
                    decimal_places=3,
                    max_digits=10,
                    validators=[django.core.validators.MinValueValidator(Decimal('0'))],
                )),
                ('is_active', models.BooleanField(default=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
            ],
        ),
        migrations.CreateModel(
            name='Supplier',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('name', models.CharField(max_length=255)),
                ('contact_person', models.CharField(blank=True, max_length=255, null=True)),
                ('phone', models.CharField(blank=True, max_length=50, null=True)),
                ('address', models.TextField(blank=True, null=True)),
                ('is_active', models.BooleanField(default=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
            ],
        ),
        migrations.CreateModel(
            name='StockTransaction',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('type', models.CharField(
                    choices=[
                        ('inward', 'Inward'),
                        ('outward', 'Outward'),
                        ('fg_inward', 'Finished Goods Inward'),
                        ('dispatch', 'Dispatch'),
                    ],
                    max_length=20,
                )),
                ('purpose', models.CharField(
                    blank=True,
                    choices=[
                        ('production_issue', 'Production Issue'),
                        ('wastage', 'Wastage'),
                        ('dispatch_to_customer', 'Dispatch to Customer'),
                        ('other', 'Other'),
                    ],
                    max_length=30,
                    null=True,
                )),
                ('quantity', models.DecimalField(
                    decimal_places=3,
                    max_digits=10,
                    validators=[django.core.validators.MinValueValidator(Decimal('0.001'))],
                )),
                ('challan_ref', models.CharField(blank=True, max_length=100, null=True)),
                ('customer_name', models.CharField(blank=True, max_length=255, null=True)),
                ('wastage_reason', models.TextField(blank=True, null=True)),
                ('transaction_date', models.DateField()),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('is_deleted', models.BooleanField(default=False)),
                ('item', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, to='inventory.item')),
                ('supplier', models.ForeignKey(
                    blank=True,
                    null=True,
                    on_delete=django.db.models.deletion.SET_NULL,
                    to='inventory.supplier',
                )),
                ('user', models.ForeignKey(
                    on_delete=django.db.models.deletion.PROTECT,
                    to=settings.AUTH_USER_MODEL,
                )),
            ],
            options={
                'ordering': ['-created_at'],
            },
        ),
    ]
