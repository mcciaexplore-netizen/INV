import os
from celery import Celery
from celery.schedules import crontab

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.production')

app = Celery('msme_inventory')
app.config_from_object('django.conf:settings', namespace='CELERY')
app.autodiscover_tasks()

app.conf.beat_schedule = {
    'daily-summary-email': {
        'task': 'apps.notifications.tasks.send_daily_summary',
        'schedule': crontab(hour=8, minute=0),
        'options': {'timezone': 'Asia/Kolkata'},
    },
}
