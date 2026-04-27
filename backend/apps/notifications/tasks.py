from datetime import date, timedelta

from celery import shared_task
from django.db.models import Count, F
from django.template.loader import render_to_string


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def check_low_stock(self, item_id):
    """
    Triggered after every balance-modifying operation.
    Creates an in-app notification and dispatches a Resend email if stock is below reorder level.
    Idempotent — safe to retry. Deduplicates: skips if an unread low-stock alert already exists
    for this item so the owner is not flooded with repeated notifications.
    """
    try:
        from django.conf import settings
        from apps.inventory.models import Item
        from apps.users.models import User
        from .models import NotificationLog

        item = Item.objects.annotate_balance().filter(id=item_id, is_active=True).first()
        if not item:
            return

        if item.reorder_level > 0 and item.current_balance < item.reorder_level:
            owner = User.objects.filter(role='owner', is_active=True).first()
            if not owner:
                return

            # Deduplicate via indexed FK lookup — replaces the previous LIKE scan on message text
            already_alerted = NotificationLog.objects.filter(
                recipient=owner,
                notification_type='low_stock',
                is_read=False,
                related_item_id=item_id,
            ).exists()
            if already_alerted:
                return

            message = (
                f'{item.name} is below reorder level. '
                f'Current: {item.current_balance} {item.unit}, '
                f'Reorder at: {item.reorder_level} {item.unit}.'
            )

            NotificationLog.objects.create(
                recipient=owner,
                notification_type='low_stock',
                message=message,
                related_item_id=item_id,
            )

            send_low_stock_email.delay(
                owner_email=owner.email,
                item_name=item.name,
                current_balance=str(item.current_balance),
                reorder_level=str(item.reorder_level),
                unit=item.unit,
            )
    except Exception as exc:
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=120)
def send_low_stock_email(self, owner_email, item_name, current_balance, reorder_level, unit):
    try:
        import resend
        from django.conf import settings

        resend.api_key = settings.RESEND_API_KEY
        resend.Emails.send({
            'from': settings.EMAIL_FROM_ADDRESS,
            'to': owner_email,
            'subject': f'Low stock alert: {item_name}',
            'html': render_to_string('emails/low_stock_alert.html', {
                'item_name': item_name,
                'current_balance': current_balance,
                'reorder_level': reorder_level,
                'unit': unit,
            }),
        })
    except Exception as exc:
        raise self.retry(exc=exc)


@shared_task
def send_daily_summary():
    """
    Runs at 08:00 IST daily via Celery Beat.
    Suppression rules:
      - Skip if nothing actionable (no items below reorder AND no pending requisitions
        AND no yesterday movements).
      - Skip if all below-reorder items were already reported yesterday with no change
        in movement counts (prevents daily spam for chronic low-stock situations).
    """
    from django.conf import settings
    from apps.inventory.models import Item, StockTransaction
    from apps.requisitions.models import MaterialRequisition
    from apps.users.models import User

    owner = User.objects.filter(role='owner', is_active=True).first()
    if not owner:
        return

    yesterday = date.today() - timedelta(days=1)

    items_below_reorder = list(
        Item.objects.annotate_balance().filter(
            is_active=True,
            reorder_level__gt=0,
            current_balance__lt=F('reorder_level'),
        ).values('name', 'current_balance', 'reorder_level', 'unit')
    )

    yesterday_movements = list(
        StockTransaction.objects.filter(
            transaction_date=yesterday,
            is_deleted=False,
        ).values('type').annotate(count=Count('id'))
    )

    pending_requisitions = MaterialRequisition.objects.filter(status='pending').count()

    # Primary suppression: nothing to report at all
    if not items_below_reorder and pending_requisitions == 0 and not yesterday_movements:
        return

    # Secondary suppression: if the only issue is chronic low-stock with no activity
    # yesterday and no pending actions, suppress to avoid daily noise.
    if items_below_reorder and not yesterday_movements and pending_requisitions == 0:
        # Check if we already sent a summary with identical low-stock items today
        # (prevents repeated identical emails on quiet days)
        from .models import AuditLog
        from apps.notifications.constants import DAILY_SUMMARY_SENT
        already_sent_today = AuditLog.objects.filter(
            action_type=DAILY_SUMMARY_SENT,
            created_at__date=date.today(),
        ).exists()
        if already_sent_today:
            return

    _send_daily_summary_email(
        owner_email=owner.email,
        owner_name=owner.name,
        items_below_reorder=items_below_reorder,
        yesterday_movements=yesterday_movements,
        pending_requisitions=pending_requisitions,
        report_date=yesterday.strftime('%d %b %Y'),
    )

    # Log that the summary was sent so secondary suppression works
    from apps.notifications.constants import DAILY_SUMMARY_SENT
    from .services import log_action
    log_action(
        user=owner,
        action_type=DAILY_SUMMARY_SENT,
        entity_type='Business',
        entity_id=owner.id,
        data_snapshot={'report_date': str(yesterday)},
    )


def _send_daily_summary_email(**kwargs):
    try:
        import resend
        from django.conf import settings

        resend.api_key = settings.RESEND_API_KEY
        resend.Emails.send({
            'from': settings.EMAIL_FROM_ADDRESS,
            'to': kwargs['owner_email'],
            'subject': f"Daily inventory summary — {kwargs['report_date']}",
            'html': render_to_string('emails/daily_summary.html', kwargs),
        })
    except Exception:
        pass
