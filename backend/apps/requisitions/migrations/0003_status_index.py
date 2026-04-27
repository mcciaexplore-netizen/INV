from django.db import migrations, models


class Migration(migrations.Migration):
    """Index on MaterialRequisition.status for dashboard pending count and list filtering."""

    dependencies = [
        ('requisitions', '0002_alter_materialrequisition_fulfilled_by_and_more'),
    ]

    operations = [
        migrations.AddIndex(
            model_name='materialrequisition',
            index=models.Index(fields=['status'], name='req_status_idx'),
        ),
    ]
