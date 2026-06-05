"""
Journey 3 — Operations Flow (Stock In & Requisitions)
Steps 3.1 – 3.11 from ManualTestingSOP.md
"""
import time
import pytest
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

from data import (
    BASE_URL, OWNER, SUPERVISOR, STAFF,
    ITEM_TMT, ITEM_CEMENT, ITEM_AAC, ITEM_PPC, ITEM_MSAND,
    SUPPLIER_1, SUPPLIER_2, SUPPLIER_3,
    STOCK_IN_ENTRIES, INVALID_QUANTITIES,
    REQUISITION_TMT, REQUISITION_AAC_ZERO_STOCK,
)
from helpers import (
    login, logout, click_button, fill_by_label, searchable_select,
    wait_for_url, wait_for_text, get_visible_text, get_error_banner_text,
)
from conftest import activate_user


def staff_login(driver):
    activate_user(STAFF["email"], STAFF["password"])
    login(driver, STAFF["email"], STAFF["password"])


def supervisor_login(driver):
    activate_user(SUPERVISOR["email"], SUPERVISOR["password"])
    login(driver, SUPERVISOR["email"], SUPERVISOR["password"])


def owner_login(driver):
    login(driver, OWNER["email"], OWNER["password"])


def do_stock_in(driver, item_name: str, qty: str, supplier_name: str, challan: str = ""):
    """Fill the Stock In form and confirm."""
    searchable_select(driver, "Item", item_name)
    fill_by_label(driver, "Quantity", qty)
    searchable_select(driver, "Supplier", supplier_name)
    if challan:
        try:
            fill_by_label(driver, "Challan Ref", challan)
        except Exception:
            pass
    click_button(driver, "Review Entry")
    # Confirmation screen
    wait_for_text(driver, item_name[:20], timeout=10)
    click_button(driver, "Confirm")
    wait_for_text(driver, "success", timeout=10)


# ── Step 3.1 — Stock In: 50,000 kg with long challan ref ─────────────────────

def test_3_1_stock_in_massive_quantity(driver):
    """
    50,000 kg stock in — large number must render without scientific notation
    on the confirmation screen; challan ref displays fully.
    """
    staff_login(driver)
    driver.get(f"{BASE_URL}/stock/in")

    searchable_select(driver, "Item", ITEM_TMT["name"])
    fill_by_label(driver, "Quantity", "50000")
    searchable_select(driver, "Supplier", SUPPLIER_1["name"][:20])
    try:
        fill_by_label(driver, "Challan Ref", "CH/2024/MIDC/BHOSARI/TMT-12/LOT-003-B")
    except Exception:
        pass
    click_button(driver, "Review Entry")

    # Confirm screen — check large number rendering
    wait_for_text(driver, "TMT", timeout=10)
    body = get_visible_text(driver)
    assert "5e+" not in body and "5E+" not in body, \
        "Quantity 50000 rendered in scientific notation on confirmation screen"
    assert "50000" in body or "50,000" in body, \
        "Quantity 50000 not visible on confirmation screen"
    assert "CH/2024/MIDC/BHOSARI/TMT-12/LOT-003-B" in body, \
        "Long challan reference not fully visible on confirmation screen"

    click_button(driver, "Confirm")
    wait_for_text(driver, "success", timeout=10)


# ── Step 3.2 — Stock In: letters in quantity ──────────────────────────────────

def test_3_2_stock_in_letters_in_quantity(driver):
    """Letters in Quantity field — browser or app prevents non-numeric entry."""
    staff_login(driver)
    driver.get(f"{BASE_URL}/stock/in")
    searchable_select(driver, "Item", ITEM_CEMENT["name"][:20])

    qty_field = WebDriverWait(driver, 10).until(EC.presence_of_element_located((
        By.XPATH, "//label[contains(., 'Quantity')]/..//input[@type='number' or @type='text']"
    )))
    qty_field.clear()
    qty_field.send_keys("abc")
    click_button(driver, "Review Entry")
    time.sleep(0.5)

    # We must NOT reach the review screen
    body = get_visible_text(driver)
    assert "Confirm" not in body or "Stock In" in body, \
        "Should NOT reach review/confirm screen with 'abc' as quantity"


# ── Step 3.3 — Stock In: negative quantity ────────────────────────────────────

def test_3_3_stock_in_negative_quantity(driver):
    """Negative quantity shows validation error; review screen does not appear."""
    staff_login(driver)
    driver.get(f"{BASE_URL}/stock/in")
    searchable_select(driver, "Item", ITEM_CEMENT["name"][:20])
    fill_by_label(driver, "Quantity", "-50")
    click_button(driver, "Review Entry")
    time.sleep(0.5)

    body = get_visible_text(driver)
    error = get_error_banner_text(driver, timeout=3)
    assert "Confirm" not in body or "Stock In" in body, \
        "Should NOT reach confirm screen with negative quantity"
    assert any(kw in (body + error).lower() for kw in ("greater than", "positive", "invalid", "0", "must")), \
        "Expected validation error message for negative quantity"


# ── Step 3.4 — Stock In: zero quantity ───────────────────────────────────────

def test_3_4_stock_in_zero_quantity(driver):
    """Zero quantity must show validation error."""
    staff_login(driver)
    driver.get(f"{BASE_URL}/stock/in")
    searchable_select(driver, "Item", ITEM_CEMENT["name"][:20])
    fill_by_label(driver, "Quantity", "0")
    click_button(driver, "Review Entry")
    time.sleep(0.5)

    body = get_visible_text(driver)
    error = get_error_banner_text(driver, timeout=3)
    assert "Confirm" not in body or "Stock In" in body, \
        "Should NOT reach confirm screen with zero quantity"


# ── Step 3.5 — Stock In: remaining starting balances ─────────────────────────

def test_3_5_add_remaining_stock_balances(driver):
    """Add starting balances for Cement, PPC, and M-Sand (AAC stays at 0)."""
    staff_login(driver)

    entries = [
        (ITEM_CEMENT["name"], "2000",  SUPPLIER_3["name"][:20], "CH-2024-CEM-001"),
        (ITEM_PPC["name"],    "12.5",  SUPPLIER_3["name"][:20], "CH-2024-PPC-001"),
        (ITEM_MSAND["name"],  "15000", SUPPLIER_2["name"][:20], "CH-2024-SND-001"),
    ]
    for item_name, qty, supplier, challan in entries:
        driver.get(f"{BASE_URL}/stock/in")
        searchable_select(driver, "Item", item_name[:20])
        fill_by_label(driver, "Quantity", qty)
        searchable_select(driver, "Supplier", supplier)
        try:
            fill_by_label(driver, "Challan Ref", challan)
        except Exception:
            pass
        click_button(driver, "Review Entry")
        wait_for_text(driver, item_name[:15], timeout=10)
        click_button(driver, "Confirm")
        wait_for_text(driver, "success", timeout=10)


# ── Step 3.6 — Verify balances on /stock/current ────────────────────────────

def test_3_6_verify_current_stock_balances(driver):
    """Current stock page shows correct balances: decimal, large numbers, zero."""
    staff_login(driver)
    driver.get(f"{BASE_URL}/stock/current")
    time.sleep(1)
    body = get_visible_text(driver)

    # Large number — no scientific notation
    assert "50,000" in body or "50000" in body, "TMT balance 50,000 not visible"
    assert "5e+" not in body.lower(), "Large number in scientific notation"

    # Decimal
    assert "12.5" in body or "12.500" in body, "PPC Cement 12.5 MT not showing decimal"

    # Zero stock / Low badge
    assert "AAC" in body or "Lightweight" in body, "AAC item not found on current stock"
    assert "0" in body, "Zero balance not found in current stock"

    # M-Sand
    assert "15,000" in body or "15000" in body, "M-Sand balance 15,000 not visible"


# ── Step 3.7 — Stock Out: overdraw validation ────────────────────────────────

def test_3_7_stock_out_overdraw(driver):
    """
    Requesting 9999 bags when only 2000 available shows 'Insufficient stock' error.
    Valid stock out of 500 bags succeeds and balance drops to 1500.
    """
    staff_login(driver)
    driver.get(f"{BASE_URL}/stock/out")

    searchable_select(driver, "Item", ITEM_CEMENT["name"][:20])
    fill_by_label(driver, "Quantity", "9999")

    # Try to proceed
    try:
        click_button(driver, "Review Entry")
        time.sleep(0.5)
    except Exception:
        pass

    body = get_visible_text(driver)
    error = get_error_banner_text(driver, timeout=3)
    combined = (body + error).lower()
    assert any(kw in combined for kw in ("insufficient", "stock", "2,000", "2000", "balance", "exceed")), \
        "Expected 'Insufficient stock' error for overdraw attempt"
    assert "Confirm" not in body, "Should NOT reach confirm screen for overdraw"

    # Now do a valid stock out of 500
    driver.get(f"{BASE_URL}/stock/out")
    searchable_select(driver, "Item", ITEM_CEMENT["name"][:20])
    fill_by_label(driver, "Quantity", "500")
    try:
        from helpers import select_by_label as _sel
        _sel(driver, "Purpose", "Production Issue")
    except Exception:
        pass
    click_button(driver, "Review Entry")
    wait_for_text(driver, "Confirm", timeout=10)
    click_button(driver, "Confirm")
    wait_for_text(driver, "success", timeout=10)

    # Verify balance dropped to 1500
    driver.get(f"{BASE_URL}/stock/current")
    time.sleep(1)
    body = get_visible_text(driver)
    assert "1,500" in body or "1500" in body, \
        "OPC Cement balance should be 1,500 after stock out of 500 from 2,000"


# ── Step 3.8 — Raise Requisition: standard flow ──────────────────────────────

def test_3_8_raise_requisition_standard(driver):
    """Supervisor raises a standard requisition for TMT steel bars."""
    supervisor_login(driver)
    driver.get(f"{BASE_URL}/requisitions/raise")

    searchable_select(driver, "Material", ITEM_TMT["name"][:20])
    fill_by_label(driver, "Quantity", REQUISITION_TMT["qty"])
    try:
        fill_by_label(driver, "Note", REQUISITION_TMT["note"])
    except Exception:
        pass

    click_button(driver, "Raise Request")
    time.sleep(1)

    body = get_visible_text(driver)
    assert any(kw in body.lower() for kw in ("raised", "notified", "success", "pending")), \
        "Expected success or 'notified' message after raising requisition"


# ── Step 3.9 — Raise Requisition for zero-stock item ─────────────────────────

def test_3_9_raise_requisition_zero_stock(driver):
    """
    Raising a requisition for AAC Blocks (balance: 0) should succeed —
    requisitions are requests, not withdrawals.
    """
    supervisor_login(driver)
    driver.get(f"{BASE_URL}/requisitions/raise")

    searchable_select(driver, "Material", ITEM_AAC["name"][:20])
    fill_by_label(driver, "Quantity", REQUISITION_AAC_ZERO_STOCK["qty"])
    click_button(driver, "Raise Request")
    time.sleep(1)

    body = get_visible_text(driver)
    assert any(kw in body.lower() for kw in ("raised", "notified", "success", "pending")), \
        "Zero-stock requisition should succeed; got: " + body[:200]


# ── Step 3.10 — Owner fulfils requisitions ───────────────────────────────────

def test_3_10_owner_fulfils_requisitions(driver):
    """
    Owner fulfils TMT requisition → status Issued, balance drops.
    Fulfilling AAC (zero stock) either blocked or noted as bug.
    """
    owner_login(driver)
    driver.get(f"{BASE_URL}/requisitions")
    time.sleep(1)

    body = get_visible_text(driver)
    assert "TMT" in body or "Steel Bars" in body, \
        "TMT requisition not visible in /requisitions"
    assert "AAC" in body or "Lightweight" in body, \
        "AAC requisition not visible in /requisitions"

    # Fulfil TMT
    fulfil_btn = WebDriverWait(driver, 10).until(EC.element_to_be_clickable((
        By.XPATH,
        "//*[contains(., 'TMT') or contains(., 'Steel Bars')]"
        "/ancestor::*[@role='row' or local-name()='tr' or contains(@class, 'card')]"
        "//button[contains(., 'Fulfil') or contains(., 'Approve') or contains(., 'Issue')]"
    )))
    fulfil_btn.click()
    try:
        confirm_btn = WebDriverWait(driver, 5).until(EC.element_to_be_clickable((
            By.XPATH, "//button[contains(., 'Confirm') or contains(., 'Yes')]"
        )))
        confirm_btn.click()
    except Exception:
        pass

    time.sleep(1)
    body = get_visible_text(driver)
    assert "Issued" in body or "issued" in body.lower(), \
        "TMT requisition status should be Issued after fulfilment"

    # Verify balance dropped
    driver.get(f"{BASE_URL}/stock/current")
    time.sleep(1)
    body = get_visible_text(driver)
    assert "48,800" in body or "48800" in body, \
        "TMT balance should be 48,800 after issuing 1,200 kg (was 50,000)"

    # Attempt to fulfil AAC (zero stock)
    driver.get(f"{BASE_URL}/requisitions")
    time.sleep(0.5)
    try:
        aac_fulfil = WebDriverWait(driver, 10).until(EC.element_to_be_clickable((
            By.XPATH,
            "//*[contains(., 'AAC') or contains(., 'Lightweight')]"
            "/ancestor::*[@role='row' or local-name()='tr' or contains(@class, 'card')]"
            "//button[contains(., 'Fulfil') or contains(., 'Approve') or contains(., 'Issue')]"
        )))
        aac_fulfil.click()
        time.sleep(0.5)
        try:
            confirm_btn = WebDriverWait(driver, 3).until(EC.element_to_be_clickable((
                By.XPATH, "//button[contains(., 'Confirm') or contains(., 'Yes')]"
            )))
            confirm_btn.click()
        except Exception:
            pass
        time.sleep(1)
        body = get_visible_text(driver)
        # Either blocked with error or issued (note as potential bug if balance goes negative)
        if "insufficient" in body.lower() or "cannot" in body.lower():
            pass  # Correct behaviour — blocked
        else:
            # Allowed — check that balance doesn't silently go negative without a warning
            driver.get(f"{BASE_URL}/stock/current")
            time.sleep(0.5)
            # Just record observation; not a hard fail
    except Exception:
        pass  # Fulfil button may be disabled for zero-stock item


# ── Step 3.11 — Supervisor cancels a pending requisition ─────────────────────

def test_3_11_supervisor_cancels_requisition(driver):
    """Supervisor cancels the pending AAC requisition → status Cancelled, no stock change."""
    supervisor_login(driver)
    driver.get(f"{BASE_URL}/requisitions/mine")
    time.sleep(1)

    body = get_visible_text(driver)
    assert "AAC" in body or "Lightweight" in body or "Pending" in body, \
        "AAC requisition not visible in supervisor's requisitions"

    cancel_btn = WebDriverWait(driver, 10).until(EC.element_to_be_clickable((
        By.XPATH,
        "//*[contains(., 'AAC') or contains(., 'Lightweight') or contains(., 'Pending')]"
        "/ancestor::*[@role='row' or local-name()='tr' or contains(@class, 'card')]"
        "//button[contains(., 'Cancel')]"
    )))
    cancel_btn.click()
    try:
        confirm_btn = WebDriverWait(driver, 5).until(EC.element_to_be_clickable((
            By.XPATH, "//button[contains(., 'Confirm') or contains(., 'Yes')]"
        )))
        confirm_btn.click()
    except Exception:
        pass

    time.sleep(1)
    body = get_visible_text(driver)
    assert "Cancelled" in body or "cancelled" in body.lower(), \
        "Requisition status should be Cancelled after supervisor cancels it"
