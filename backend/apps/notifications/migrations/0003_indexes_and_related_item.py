import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    """
    Add composite indexes on NotificationLog and AuditLog, and add a
    related_item FK to NotificationLog for O(1) low-stock deduplication.
    """

    dependencies = [
        ('notifications', '0002_alter_notificationlog_recipient'),
        ('inventory', '0001_initial'),
    ]

    operations = [
        # FK on NotificationLog → inventory.Item (replaces message__contains LIKE scan)
        migrations.AddField(
            model_name='notificationlog',
            name='related_item',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='notifications',
                to='inventory.item',
            ),
        ),
        # Composite index for the 30s unread notification poll
        migrations.AddIndex(
            model_name='notificationlog',
            index=models.Index(fields=['recipient', 'is_read'], name='notif_recipient_read_idx'),
        ),
        # Composite index for low-stock deduplication check
        migrations.AddIndex(
            model_name='notificationlog',
            index=models.Index(
                fields=['recipient', 'notification_type', 'is_read'],
                name='notif_type_read_idx',
            ),
        ),
        # Index on AuditLog.created_at for ORDER BY on every list query
        migrations.AddIndex(
            model_name='auditlog',
            index=models.Index(fields=['created_at'], name='audit_created_at_idx'),
        ),
        # Index on AuditLog.action_type for filter queries
        migrations.AddIndex(
            model_name='auditlog',
            index=models.Index(fields=['action_type'], name='audit_action_type_idx'),
        ),
    ]
