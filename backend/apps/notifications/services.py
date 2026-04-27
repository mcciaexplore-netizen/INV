from .models import AuditLog


def log_action(user, action_type, entity_type, entity_id, data_snapshot=None):
    """
    Central audit log writer. Every module must use this function — never
    write to AuditLog directly from views or serializers.
    """
    AuditLog.objects.create(
        user=user,
        action_type=action_type,
        entity_type=entity_type,
        entity_id=entity_id,
        data_snapshot=data_snapshot or {},
    )
