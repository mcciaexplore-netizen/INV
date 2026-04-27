from django.db import migrations, models


class Migration(migrations.Migration):
    """Index on StockAdjustment.status for dashboard pending count and list filtering."""

    dependencies = [
        ('adjustments', '0003_alter_stockadjustment_flagged_by_and_more'),
    ]

    operations = [
        migrations.AddIndex(
            model_name='stockadjustment',
            index=models.Index(fields=['status'], name='adj_status_idx'),
        ),
    ]
