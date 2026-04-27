from django.urls import path

from ..views.auth import (
    FirstLoginSetPasswordView,
    LoginView,
    LogoutView,
    MeView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    TokenRefreshView,
)

urlpatterns = [
    path('login/', LoginView.as_view(), name='auth-login'),
    path('refresh/', TokenRefreshView.as_view(), name='auth-refresh'),
    path('logout/', LogoutView.as_view(), name='auth-logout'),
    path('me/', MeView.as_view(), name='auth-me'),
    path('password-reset/request/', PasswordResetRequestView.as_view(), name='auth-pw-reset-request'),
    path('password-reset/confirm/', PasswordResetConfirmView.as_view(), name='auth-pw-reset-confirm'),
    path('first-login/set-password/', FirstLoginSetPasswordView.as_view(), name='auth-first-login'),
]
