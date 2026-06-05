"""
Shared Selenium utilities for all test journeys.
"""
import time
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import WebDriverWait, Select
from selenium.webdriver.support import expected_conditions as EC

from data import BASE_URL


# ── Wait helpers ──────────────────────────────────────────────────────────────

def wait_for(driver, by, value, timeout=10):
    return WebDriverWait(driver, timeout).until(
        EC.presence_of_element_located((by, value))
    )


def wait_clickable(driver, by, value, timeout=10):
    return WebDriverWait(driver, timeout).until(
        EC.element_to_be_clickable((by, value))
    )


def wait_for_url(driver, partial_url, timeout=10):
    WebDriverWait(driver, timeout).until(EC.url_contains(partial_url))


def wait_for_text(driver, text, timeout=10):
    WebDriverWait(driver, timeout).until(
        EC.presence_of_element_located((By.XPATH, f"//*[contains(., '{text}')]"))
    )


def wait_for_text_gone(driver, text, timeout=10):
    WebDriverWait(driver, timeout).until_not(
        EC.presence_of_element_located((By.XPATH, f"//*[contains(text(), '{text}')]"))
    )


def element_text_contains(driver, by, value, text, timeout=10):
    el = wait_for(driver, by, value, timeout)
    assert text in el.text, f"Expected '{text}' in element text, got: '{el.text}'"
    return el


# ── Authentication ────────────────────────────────────────────────────────────

def login(driver, email: str, password: str, go_to_login: bool = True):
    if go_to_login:
        driver.get(f"{BASE_URL}/login")
    identifier = wait_for(driver, By.XPATH, "//input[@placeholder='you@example.com' or @type='email' or @type='text'][1]")
    identifier.clear()
    identifier.send_keys(email)
    pwd_field = wait_for(driver, By.XPATH, "//input[@type='password']")
    pwd_field.clear()
    pwd_field.send_keys(password)
    click_button(driver, "Sign in")
    # Wait for redirect to authenticated area OR PIN setup screen for non-owner users
    WebDriverWait(driver, 15).until(lambda d: (
        "/login" not in d.current_url
        or "Quick PIN" in d.find_element(By.TAG_NAME, "body").text
        or "Set a Quick" in d.find_element(By.TAG_NAME, "body").text
    ))
    # If PIN setup prompt appeared, skip it
    body = driver.find_element(By.TAG_NAME, "body").text
    if "Quick PIN" in body or "Set a Quick" in body:
        click_button(driver, "Skip for now", timeout=5)
        WebDriverWait(driver, 10).until(lambda d: "/login" not in d.current_url)


def logout(driver):
    try:
        btn = wait_clickable(driver, By.XPATH, "//button[contains(., 'Logout') or contains(., 'Sign out')]", timeout=5)
        btn.click()
        wait_for_url(driver, "/login", timeout=10)
    except Exception:
        driver.get(f"{BASE_URL}/login")


# ── Form interaction ──────────────────────────────────────────────────────────

def _type_into(driver, element, value: str) -> None:
    """
    Set a value on a React 18 controlled input/textarea.

    Uses the native HTMLInputElement prototype setter + bubbling 'input' and
    'change' events — the same technique React Testing Library uses.  Selenium's
    send_keys only fires keyboard events; Chrome may reset the DOM value back to
    the current React state before React can process onChange, leaving the field
    empty.  The native-setter approach bypasses that race entirely.
    """
    try:
        element.click()
    except Exception:
        driver.execute_script("arguments[0].click();", element)

    tag = element.tag_name.lower()
    proto = (
        "window.HTMLTextAreaElement.prototype"
        if tag == "textarea"
        else "window.HTMLInputElement.prototype"
    )
    driver.execute_script(
        f"Object.getOwnPropertyDescriptor({proto},'value').set.call(arguments[0],arguments[1]);"
        "arguments[0].dispatchEvent(new Event('input',{bubbles:true}));"
        "arguments[0].dispatchEvent(new Event('change',{bubbles:true}));",
        element,
        value,
    )
    time.sleep(0.15)


def js_fill(driver, element, value: str) -> None:
    """Public alias for _type_into — use for inputs found without fill_by_label."""
    _type_into(driver, element, value)


def fill_by_label(driver, label_text: str, value: str, clear: bool = True):
    """Fill an <input> or <textarea> whose <label> contains label_text."""
    WebDriverWait(driver, 10).until(
        EC.presence_of_element_located((By.XPATH, f"//label[contains(normalize-space(.), '{label_text}')]"))
    )

    # Strategy 1: label → following-sibling input/textarea (most common pattern:
    #   <div><label>X</label><input .../></div>)
    for tag in ('input', 'textarea'):
        siblings = driver.find_elements(
            By.XPATH,
            f"//label[contains(normalize-space(.), '{label_text}')]/following-sibling::{tag}[1]"
        )
        if siblings:
            _type_into(driver, siblings[0], value)
            return siblings[0]

    # Strategy 2: for= attribute linkage
    for lbl in driver.find_elements(By.XPATH, f"//label[contains(normalize-space(.), '{label_text}')]"):
        for_id = lbl.get_attribute('for')
        if for_id:
            try:
                el = driver.find_element(By.ID, for_id)
                _type_into(driver, el, value)
                return el
            except Exception:
                pass

    # Strategy 3: parent container fallback (input inside sibling wrapper div)
    for lbl in driver.find_elements(By.XPATH, f"//label[contains(normalize-space(.), '{label_text}')]"):
        parent = lbl.find_element(By.XPATH, '..')
        for tag in ('input', 'textarea'):
            candidates = parent.find_elements(By.TAG_NAME, tag)
            if candidates:
                _type_into(driver, candidates[0], value)
                return candidates[0]

    raise RuntimeError(f"Could not find input for label: '{label_text}'")


def select_by_label(driver, label_text: str, visible_text: str):
    """Select an <option> in a <select> whose <label> contains label_text."""
    labels = driver.find_elements(By.XPATH, f"//label[contains(normalize-space(.), '{label_text}')]")
    for label in labels:
        for_id = label.get_attribute("for")
        if for_id:
            try:
                Select(driver.find_element(By.ID, for_id)).select_by_visible_text(visible_text)
                return
            except Exception:
                pass
        parent = label.find_element(By.XPATH, "..")
        selects = parent.find_elements(By.TAG_NAME, "select")
        if selects:
            Select(selects[0]).select_by_visible_text(visible_text)
            return
    raise RuntimeError(f"Could not find <select> for label: '{label_text}'")


def searchable_select(driver, label_text: str, option_text: str, timeout: int = 10):
    """
    Interact with the custom SearchableSelect component.
    Structure: <label> + <div.relative><button> (trigger) / <input placeholder='Type to search…'> / <ul><li>
    """
    wait = WebDriverWait(driver, timeout)

    trigger = wait.until(EC.element_to_be_clickable((
        By.XPATH,
        f"//label[contains(normalize-space(.), '{label_text}')]"
        f"/following-sibling::div[1]//button[@type='button']"
        f" | "
        f"//label[contains(normalize-space(.), '{label_text}')]"
        f"/..//button[@type='button'][1]"
    )))
    trigger.click()

    search_input = wait.until(EC.presence_of_element_located((
        By.XPATH, "//input[@placeholder='Type to search…']"
    )))
    search_input.send_keys(option_text)

    option = wait.until(EC.element_to_be_clickable((
        By.XPATH, f"//ul/li[contains(normalize-space(.), '{option_text}')]"
    )))
    option.click()


def click_button(driver, text: str, timeout: int = 10):
    btn = WebDriverWait(driver, timeout).until(EC.element_to_be_clickable((
        By.XPATH, f"//button[contains(normalize-space(.), '{text}')]"
    )))
    btn.click()
    return btn


def get_error_banner_text(driver, timeout: int = 5) -> str:
    """Poll the page body for known error phrases."""
    known_errors = (
        "Invalid credentials", "Login failed", "Invalid email",
        "deactivated", "Too many", "rate limit", "Incorrect", "required", "error",
    )
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            body = driver.find_element(By.TAG_NAME, "body").text
            for phrase in known_errors:
                if phrase.lower() in body.lower():
                    return phrase
        except Exception:
            pass
        time.sleep(0.3)
    return ""


def get_visible_text(driver) -> str:
    return driver.find_element(By.TAG_NAME, "body").text


# ── localStorage ──────────────────────────────────────────────────────────────

def ls_get(driver, key: str):
    return driver.execute_script(f"return localStorage.getItem('{key}');")


def ls_set(driver, key: str, value: str):
    driver.execute_script(f"localStorage.setItem('{key}', '{value}');")


def ls_remove(driver, key: str):
    driver.execute_script(f"localStorage.removeItem('{key}');")


def ls_clear(driver):
    driver.execute_script("localStorage.clear();")


def ss_get(driver, key: str):
    return driver.execute_script(f"return sessionStorage.getItem('{key}');")


def ss_remove(driver, key: str):
    driver.execute_script(f"sessionStorage.removeItem('{key}');")


# ── Network (Chrome DevTools Protocol) ───────────────────────────────────────

def set_network_offline(driver, offline: bool = True):
    """Toggle offline mode via CDP (Selenium 4 / Chrome only)."""
    driver.execute_cdp_cmd("Network.enable", {})
    driver.execute_cdp_cmd("Network.emulateNetworkConditions", {
        "offline":             offline,
        "downloadThroughput": -1,
        "uploadThroughput":   -1,
        "latency":             0,
    })


# ── JWT token (for raw API calls) ─────────────────────────────────────────────

def get_jwt_token(email: str, password: str) -> str:
    """Obtain a JWT access token via the REST API."""
    import requests
    from data import API_BASE
    resp = requests.post(f"{API_BASE}/auth/login/", json={"identifier": email, "password": password}, timeout=10)
    resp.raise_for_status()
    return resp.json().get("access") or resp.json().get("token")
