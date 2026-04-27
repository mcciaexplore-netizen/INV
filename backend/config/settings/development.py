import environ
from .base import *  # noqa: F401, F403

env = environ.Env()

# Read .env file when running locally
environ.Env.read_env(BASE_DIR / '.env')  # noqa: F405

DEBUG = True

ALLOWED_HOSTS = env.list('DJANGO_ALLOWED_HOSTS', default=['localhost', '127.0.0.1'])

# Safety guard: this settings file must never run outside a local environment.
# If DJANGO_ENV is set to anything other than 'development' or 'local', refuse to start.
_env_name = env.str('DJANGO_ENV', default='development')
assert _env_name in ('development', 'local'), (
    f"development.py loaded in non-local environment '{_env_name}'. "
    "Use a production settings module instead."
)

# Relax CORS for local development
CORS_ALLOW_ALL_ORIGINS = True

# Show emails in console during development
EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
