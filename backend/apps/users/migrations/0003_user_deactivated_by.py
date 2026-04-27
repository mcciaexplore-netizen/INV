from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('users', '0002_user_invite_token'),
    ]

    operations = [
        migrations.AddField(
            model_name='user',
            name='deactivated_by_name',
            field=models.CharField(blank=True, max_length=255, null=True),
        ),
        migrations.AddField(
            model_name='user',
            name='deactivated_by_role',
            field=models.CharField(blank=True, max_length=20, null=True),
        ),
    ]
