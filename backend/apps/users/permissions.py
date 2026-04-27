from rest_framework.permissions import BasePermission


class IsOwner(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'owner'


class IsStaff(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'staff'


class IsSupervisor(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'supervisor'


class IsOwnerOrStaff(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role in ('owner', 'staff')


class IsOwnerOrSupervisor(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role in ('owner', 'supervisor')


class IsOwnerOrReadOnly(BasePermission):
    """Owner can write; all authenticated users can read."""

    def has_permission(self, request, view):
        if not request.user.is_authenticated:
            return False
        if request.method in ('GET', 'HEAD', 'OPTIONS'):
            return True
        return request.user.role == 'owner'


class IsOwnerOrUMGrantedSupervisor(BasePermission):
    """Owner, or a supervisor with um_access_granted=True."""

    def has_permission(self, request, view):
        if not request.user.is_authenticated:
            return False
        if request.user.role == 'owner':
            return True
        return request.user.role == 'supervisor' and request.user.um_access_granted
