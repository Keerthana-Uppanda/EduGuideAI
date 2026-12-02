from rest_framework.permissions import SAFE_METHODS, BasePermission

from core.models import UserProfile


def user_role(user) -> str:
    if not user or not user.is_authenticated:
        return ""
    if user.is_staff or user.is_superuser:
        return UserProfile.ROLE_ADMIN
    profile, _ = UserProfile.objects.get_or_create(user=user)
    return profile.role


class IsAdminRole(BasePermission):
    message = "Administrator access is required."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and user_role(request.user) == UserProfile.ROLE_ADMIN)


class IsStudent(BasePermission):
    message = "This area is for student accounts."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and user_role(request.user) == UserProfile.ROLE_STUDENT)


class IsParent(BasePermission):
    message = "This area is for parent/guardian accounts."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and user_role(request.user) == UserProfile.ROLE_PARENT)


class ReadAuthenticatedWriteAdmin(BasePermission):
    """Any signed-in user may read; only administrators may write."""

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in SAFE_METHODS:
            return True
        return user_role(request.user) == UserProfile.ROLE_ADMIN
