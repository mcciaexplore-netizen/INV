import os
import subprocess
import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from webdriver_manager.chrome import ChromeDriverManager

BACKEND_DIR = os.path.normpath(os.path.join(os.path.dirname(__file__), "..", "backend"))
VENV_PYTHON  = os.path.join(BACKEND_DIR, "venv", "Scripts", "python.exe")
MANAGE_PY    = os.path.join(BACKEND_DIR, "manage.py")


def _make_driver(headless: bool | None = None):
    if headless is None:
        headless = os.environ.get("SELENIUM_HEADLESS", "").strip() == "1"
    options = Options()
    if headless:
        options.add_argument("--headless=new")
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    options.add_argument("--window-size=1366,768")
    options.add_argument("--disable-extensions")
    service = Service(ChromeDriverManager().install())
    d = webdriver.Chrome(service=service, options=options)
    # Do NOT set implicitly_wait — it conflicts with WebDriverWait (each failed poll
    # would block for the implicit wait duration instead of the expected 0.5 s).
    return d


@pytest.fixture
def driver():
    """Primary browser window."""
    d = _make_driver()
    yield d
    d.quit()


@pytest.fixture
def second_driver():
    """Second browser window for multi-session tests (e.g. deactivation flow)."""
    d = _make_driver()
    yield d
    d.quit()


def run_django_shell(script: str) -> str:
    """
    Execute arbitrary Python inside the Django shell and return stdout.
    The script string is piped to `manage.py shell` via stdin.
    """
    env = {
        **os.environ,
        "DJANGO_SETTINGS_MODULE": "config.settings.development",
    }
    result = subprocess.run(
        [VENV_PYTHON, MANAGE_PY, "shell"],
        input=script,
        capture_output=True,
        text=True,
        cwd=BACKEND_DIR,
        env=env,
        timeout=30,
    )
    if result.returncode != 0:
        raise RuntimeError(f"Django shell failed:\n{result.stderr}")
    return result.stdout


def activate_user(email: str, password: str) -> None:
    """Activate a user account and set their password via Django shell."""
    script = f"""
from apps.users.models import User
u = User.objects.get(email='{email}')
u.set_password('{password}')
u.is_active = True
u.force_password_change = False
u.save()
print('activated:', u.email)
"""
    run_django_shell(script)


def deactivate_user(email: str) -> None:
    """Deactivate a user account via Django shell."""
    script = f"""
from apps.users.models import User
u = User.objects.get(email='{email}')
u.is_active = False
u.save()
print('deactivated:', u.email)
"""
    run_django_shell(script)


@pytest.fixture(scope="session", autouse=True)
def clean_test_users():
    """
    Delete test-data users (Supervisor and Staff from data.py) before the suite
    runs so that invite tests start from a clean slate on every run.
    Errors are swallowed — it is fine if the users don't exist yet.
    """
    try:
        from data import SUPERVISOR, STAFF
        emails = [SUPERVISOR["email"], STAFF["email"]]
        quoted = ", ".join(f"'{e}'" for e in emails)
        run_django_shell(f"""
from apps.users.models import User
deleted, _ = User.objects.filter(email__in=[{quoted}]).delete()
print('pre-suite cleanup: deleted', deleted, 'test users')
""")
    except Exception:
        pass
    yield
