import uuid

from django.db import migrations


def create_default_business(apps, schema_editor):
    Business = apps.get_model('core', 'Business')
    if not Business.objects.exists():
        Business.objects.create(
            id=uuid.uuid4(),
            company_name='My Business',
            address='',
            wizard_completed=False,
        )


def reverse_create_default_business(apps, schema_editor):
    Business = apps.get_model('core', 'Business')
    Business.objects.filter(company_name='My Business').delete()


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(
            create_default_business,
            reverse_create_default_business,
        ),
    ]
