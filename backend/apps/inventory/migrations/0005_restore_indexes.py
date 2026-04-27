from django.db import migrations, models


class Migration(migrations.Migration):
    """Restore performance indexes removed in 0003, and add index on StockTransaction.type."""

    dependencies = [
        ('inventory', '0004_alter_stocktransaction_user'),
    ]

    operations = [
        migrations.AddIndex(
            model_name='stocktransaction',
            index=models.Index(fields=['item', 'is_deleted'], name='inv_st_item_deleted_idx'),
        ),
        migrations.AddIndex(
            model_name='stocktransaction',
            index=models.Index(fields=['transaction_date'], name='inv_st_date_idx'),
        ),
        migrations.AddIndex(
            model_name='stocktransaction',
            index=models.Index(fields=['user', 'created_at'], name='inv_st_user_created_idx'),
        ),
        migrations.AddIndex(
            model_name='item',
            index=models.Index(fields=['is_active'], name='inv_item_active_idx'),
        ),
        migrations.AddIndex(
            model_name='stocktransaction',
            index=models.Index(fields=['type'], name='inv_st_type_idx'),
        ),
    ]
