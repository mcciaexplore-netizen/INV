import uuid

from django.db import models


class StockAdjustment(models.Model):
    STATUS_PENDING = 'pending'
    STATUS_APPROVED = 'approved'
    STATUS_REJECTED = 'rejected'

    STATUS_CHOICES = [
        (STATUS_PENDING, 'Pending'),
        (STATUS_APPROVED, 'Approved'),
        (STATUS_REJECTED, 'Rejected'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    item = models.ForeignKey('inventory.Item', on_delete=models.PROTECT)
    flagged_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='flagged_adjustments',
    )
    system_balance = models.DecimalField(max_digits=10, decimal_places=3)
    physical_count = models.DecimalField(max_digits=10, decimal_places=3)
    reason = models.TextField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)
    reviewed_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_adjustments',
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    flagged_at = models.DateTimeField(auto_now_add=True, null=True)

    class Meta:
        ordering = ['-flagged_at']

    def __str__(self):
        return f'{self.item.name} — {self.status}'
