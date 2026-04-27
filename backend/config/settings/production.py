import environ
from .base import *  # noqa: F401, F403

env = environ.Env()

DEBUG = False

# Hard fail at startup if someone accidentally deploys with DEBUG=True
assert not DEBUG, "DEBUG must be False in production — check DJANGO_SETTINGS_MODULE"

ALLOWED_HOSTS = env.list('DJANGO_ALLOWED_HOSTS')

# Security
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SECURE_SSL_REDIRECT = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True

# Cookie settings for JWT refresh token
SESSION_COOKIE_SAMESITE = 'Strict'
CSRF_COOKIE_SAMESITE = 'Strict'
