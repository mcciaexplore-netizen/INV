from rest_framework.throttling import AnonRateThrottle


class LoginRateThrottle(AnonRateThrottle):
    scope = 'auth_login'


class PasswordResetRateThrottle(AnonRateThrottle):
    scope = 'auth_reset'


class TokenRefreshRateThrottle(AnonRateThrottle):
    scope = 'auth_refresh'
