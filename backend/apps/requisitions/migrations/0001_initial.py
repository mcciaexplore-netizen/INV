import uuid
from decimal import Decimal

import django.core.validators
import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ('inventory', '0001_initial'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='MaterialRequisition',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('quantity_requested', models.DecimalField(
                    decimal_places=3,
                    max_digits=10,
                    validators=[django.core.validators.MinValueValidator(Decimal('0.001'))],
                )),
                ('status', models.CharField(
                    choices=[
                        ('pending', 'Pending'),
                        ('fulfilled', 'Fulfilled'),
                        ('cancelled', 'Cancelled'),
                    ],
                    default='pending',
                    max_length=20,
                )),
                ('raised_at', models.DateTimeField(auto_now_add=True)),
                ('fulfilled_at', models.DateTimeField(blank=True, null=True)),
                ('item', models.ForeignKey(
                    on_delete=django.db.models.deletion.PROTECT,
                    to='inventory.item',
                )),
                ('raised_by', models.ForeignKey(
                    on_delete=django.db.models.deletion.PROTECT,
                    related_name='raised_requisitions',
                    to=settings.AUTH_USER_MODEL,
                )),
                ('fulfilled_by', models.ForeignKey(
                    blank=True,
                    null=True,
                    on_delete=django.db.models.deletion.PROTECT,
                    related_name='fulfilled_requisitions',
                    to=settings.AUTH_USER_MODEL,
                )),
            ],
            options={
                'ordering': ['-raised_at'],
            },
        ),
    ]
