import re
import uuid

from django.core.exceptions import ValidationError
from django.db import models


def validate_gstin(value):
    # Real GSTIN format: 2-digit state code + 10-char PAN + 1 entity number + 1 Z + 1 check digit
    # e.g. 27ABCDE1234F1Z5
    if value and not re.match(r'^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}Z[A-Z\d]{1}$', value):
        raise ValidationError(
            'Invalid GSTIN format. Expected format: 27ABCDE1234F1Z5 '
            '(2-digit state code + PAN + entity + Z + check digit).'
        )


class Business(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company_name = models.CharField(max_length=255)
    address = models.TextField()
    gstin = models.CharField(
        max_length=15,
        blank=True,
        null=True,
        validators=[validate_gstin],
    )
    logo_url = models.URLField(blank=True, null=True)
    wizard_completed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = 'Businesses'

    def __str__(self):
        return self.company_name
