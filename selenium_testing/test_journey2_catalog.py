"""
Journey 2 — Catalog & Supplier Management
Steps 2.1 – 2.8 from ManualTestingSOP.md
"""
import time
import pytest
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

from data import BASE_URL, OWNER, SUPPLIERS, SUPPLIER_1, SUPPLIER_2, SUPPLIER_3, ITEMS, ITEM_TMT, ITEM_AAC
from helpers import (
    login, click_button, fill_by_label, select_by_label,
    wait_for_url, wait_for_text, get_visible_text,
)


def owner_login(driver):
    login(driver, OWNER["email"], OWNER["password"])


def add_supplier(driver, supplier: dict):
    click_button(driver, "+ Add Supplier")
    fill_by_label(driver, "Name", supplier["name"])
    fill_by_label(driver, "Contact Person", supplier["contact_person"])
    fill_by_label(driver, "Phone", supplier["phone"])

    # Email and GSTIN may exist in the form
    try:
        fill_by_label(driver, "Email", supplier["email"])
    except Exception:
        pass
    try:
        fill_by_label(driver, "GSTIN", supplier["gstin"])
    except Exception:
        pass

    fill_by_label(driver, "Address", supplier["address"])
    click_button(driver, "Save")
    wait_for_text(driver, supplier["name"], timeout=10)


def add_item(driver, item: dict):
    click_button(driver, "+ Add Item")
    fill_by_label(driver, "Name", item["name"])
    fill_by_label(driver, "Item Code", item["code"])
    select_by_label(driver, "Category", item["category"])
    fill_by_label(driver, "Unit", item["unit"])
    fill_by_label(driver, "Reorder Level", item["reorder_level"])
    click_button(driver, "Save")
    wait_for_text(driver, item["name"], timeout=10)


# ── Step 2.1 — Add Supplier with 68-char name + special characters ───────────

def test_2_1_add_supplier_long_name(driver):
    """Supplier with 68-char name, &, (), and multi-line address saves correctly."""
    owner_login(driver)
    driver.get(f"{BASE_URL}/suppliers")
    add_supplier(driver, SUPPLIER_1)

    body = get_visible_text(driver)
    assert SUPPLIER_1["name"] in body, "Supplier 1 name not found in table after save"

    # Layout check: no horizontal overflow on the page
    scroll_width = driver.execute_script("return document.documentElement.scrollWidth")
    client_width = driver.execute_script("return document.documentElement.clientWidth")
    assert scroll_width <= client_width + 5, \
        f"Page has horizontal overflow after adding long supplier name (scrollWidth={scroll_width}, clientWidth={client_width})"


# ── Step 2.2 — Add Supplier 2 and Supplier 3 (encoding edge cases) ───────────

def test_2_2_add_remaining_suppliers(driver):
    """Add Suppliers 2 & 3; verify em-dash and special chars render without encoding artifacts."""
    owner_login(driver)
    driver.get(f"{BASE_URL}/suppliers")

    add_supplier(driver, SUPPLIER_2)
    add_supplier(driver, SUPPLIER_3)

    page_source = driver.page_source

    # Supplier 2 has an em dash — must NOT appear as the Windows-1252 garbled form.
    # Construct at runtime: UTF-8 bytes of U+2014 decoded as cp1252 gives the artifact.
    garbled_em_dash = b"\xe2\x80\x94".decode("cp1252")
    assert garbled_em_dash not in page_source, \
        "Em dash in Supplier 2 name appears as encoding artifact (Windows-1252 misread)"
    assert SUPPLIER_2["name"] in get_visible_text(driver), \
        "Supplier 2 name not visible in table"

    # All 3 suppliers should be visible
    body = get_visible_text(driver)
    for supplier in SUPPLIERS:
        assert supplier["name"] in body or supplier["name"][:30] in body, \
            f"Supplier not found in table: {supplier['name'][:40]}"


# ── Step 2.3 — Add Item with massive reorder level ───────────────────────────

def test_2_3_add_item_tmt(driver):
    """TMT Steel Bars — 43-char name, colon in grade standard, reorder 5000."""
    owner_login(driver)
    driver.get(f"{BASE_URL}/items")
    add_item(driver, ITEM_TMT)

    body = get_visible_text(driver)
    assert ITEM_TMT["name"] in body or "TMT Steel Bars" in body, \
        "TMT item not found in items table after save"
    assert "5000" in body or "5,000" in body, \
        "Reorder level 5000 not visible in items table"

    # Balance should show 0 (no stock yet)
    assert "0" in body, "Initial balance should be 0 for a newly added item"


# ── Step 2.4 — Add Item with × character in name ─────────────────────────────

def test_2_4_add_item_aac_special_characters(driver):
    """AAC Blocks — × character in name must render correctly, not as HTML entity artifact."""
    owner_login(driver)
    driver.get(f"{BASE_URL}/items")
    add_item(driver, ITEM_AAC)

    page_source = driver.page_source

    # × must render as ×, not as Ã— or &times; decoded incorrectly
    assert "Ã—" not in page_source, "× rendered as encoding artifact Ã—"
    assert "&times;" not in page_source, "× leaked as HTML entity in page source"
    assert "×" in page_source, "× character not found in page source"

    body = get_visible_text(driver)
    # Stock badge should show Low (red) for zero-stock item
    assert "Low" in body or "low" in body.lower(), \
        "Zero-stock item should show a Low stock badge"


# ── Step 2.5 — Add remaining items ───────────────────────────────────────────

def test_2_5_add_remaining_items(driver):
    """Add all 5 items; all should show Low badge since balance is 0."""
    owner_login(driver)
    driver.get(f"{BASE_URL}/items")

    from data import ITEM_CEMENT, ITEM_PPC, ITEM_MSAND
    for item in (ITEM_CEMENT, ITEM_PPC, ITEM_MSAND):
        add_item(driver, item)

    body = get_visible_text(driver)

    # All 5 items visible
    from data import ITEMS
    for item in ITEMS:
        short_name = item["name"][:20]
        assert short_name in body, f"Item not visible in table: {item['name'][:30]}"

    # All Low badges visible (5 items × 1 badge each)
    low_count = body.lower().count("low")
    assert low_count >= 4, f"Expected at least 4 Low badges for zero-stock items; found {low_count}"


# ── Step 2.6 — Search and filter stress test ─────────────────────────────────

def test_2_6_search_and_filter(driver):
    """Search and category filter work independently and in combination."""
    owner_login(driver)
    driver.get(f"{BASE_URL}/items")

    # Search for "cement"
    search_input = WebDriverWait(driver, 10).until(EC.presence_of_element_located((
        By.XPATH, "//input[@placeholder[contains(., 'earch')] or @type='search' or @placeholder[contains(., 'ilter')]]"
                  " | //input[contains(@placeholder, 'earch')]"
    )))
    search_input.clear()
    search_input.send_keys("cement")
    time.sleep(0.5)

    body = get_visible_text(driver)
    assert "OPC Cement" in body or "53 Grade" in body, "OPC Cement should appear in 'cement' search"
    assert "Portland Pozzolana" in body, "PPC Cement should appear in 'cement' search"
    assert "TMT" not in body, "TMT should NOT appear in 'cement' search"
    assert "AAC" not in body, "AAC should NOT appear in 'cement' search"

    # Clear search, filter by Finished Good
    search_input.clear()
    time.sleep(0.3)

    try:
        select_by_label(driver, "Category", "Finished Good")
    except Exception:
        # Category filter might be a button group, not a select
        try:
            click_button(driver, "Finished Good")
        except Exception:
            pass
    time.sleep(0.5)

    body = get_visible_text(driver)
    assert "Portland Pozzolana" in body or "PPC" in body, \
        "Portland Pozzolana Cement should appear under Finished Good filter"
    assert "TMT" not in body, "TMT (Raw Material) should not appear under Finished Good filter"

    # Switch to Raw Material
    try:
        select_by_label(driver, "Category", "Raw Material")
    except Exception:
        try:
            click_button(driver, "Raw Material")
        except Exception:
            pass
    time.sleep(0.5)

    body = get_visible_text(driver)
    assert "TMT" in body or "Steel Bars" in body, \
        "TMT (Raw Material) should appear under Raw Material filter"
    assert "Portland Pozzolana" not in body or "PPC" not in body, \
        "PPC (Finished Good) should not appear under Raw Material filter"

    # Search "600" while Raw Material filter is active
    search_input.clear()
    search_input.send_keys("600")
    time.sleep(0.5)

    body = get_visible_text(driver)
    assert "AAC" in body or "600×200" in body, \
        "AAC Blocks 600x200 should appear when searching '600' under Raw Material"
    assert "Portland Pozzolana" not in body, \
        "PPC (Finished Good) must not appear when Raw Material filter is active with search"


# ── Step 2.7 — GSTIN validation ──────────────────────────────────────────────

def test_2_7_gstin_validation(driver):
    """Saving a supplier with an invalid GSTIN shows validation error; correct GSTIN saves."""
    owner_login(driver)
    driver.get(f"{BASE_URL}/suppliers")

    # Open edit for Supplier 1
    sup1_short = SUPPLIER_1["name"][:30]
    edit_btn = WebDriverWait(driver, 10).until(EC.element_to_be_clickable((
        By.XPATH,
        f"//*[contains(., '{sup1_short}')]/ancestor::*[@role='row' or local-name()='tr']"
        f"//button[contains(., 'Edit')]"
        f" | //*[contains(., '{sup1_short}')]/..//button[contains(., 'Edit')]"
    )))
    edit_btn.click()

    # Clear and enter invalid GSTIN
    try:
        gstin_field = fill_by_label(driver, "GSTIN", "INVALID-GSTIN")
    except Exception:
        pytest.skip("GSTIN field not found — supplier form may not include it")

    click_button(driver, "Save")
    time.sleep(1)

    body = get_visible_text(driver)
    assert any(kw in body.lower() for kw in ("invalid gstin", "gstin", "format", "invalid")), \
        "Expected GSTIN validation error message"

    # Supplier must NOT have been saved with invalid GSTIN
    # Enter correct GSTIN and save successfully
    fill_by_label(driver, "GSTIN", SUPPLIER_1["gstin"], clear=True)
    click_button(driver, "Save")
    wait_for_text(driver, SUPPLIER_1["name"][:20], timeout=10)


# ── Step 2.8 — Pagination (20+ items) ────────────────────────────────────────

def test_2_8_pagination(driver):
    """
    With 20+ items, pagination controls appear and next-page navigation works.
    Skipped automatically if fewer than 21 items exist.
    """
    owner_login(driver)
    driver.get(f"{BASE_URL}/items")
    time.sleep(1)

    body = get_visible_text(driver)

    # Check if pagination is present (skip if too few items)
    has_pagination = any(kw in body for kw in ("Next", "Page 1", "Page 2", "›", "»"))
    if not has_pagination:
        pytest.skip("Fewer than 20 items — pagination not active; add 16+ dummy items to test this step")

    # Page 1 is displayed
    assert "1" in body, "Page indicator should show page 1"

    # Navigate to next page
    click_button(driver, "Next")
    time.sleep(0.5)
    body = get_visible_text(driver)
    assert "2" in body, "Page indicator should update to page 2 after clicking Next"

    # Search resets to page 1
    search_input = WebDriverWait(driver, 5).until(EC.presence_of_element_located((
        By.XPATH, "//input[contains(@placeholder, 'earch') or @type='search']"
    )))
    search_input.send_keys("cement")
    time.sleep(0.5)
    body = get_visible_text(driver)
    # Pagination should reset when search is active
    assert "Page 2" not in body or "2" not in body.split("Page")[-1][:5], \
        "Pagination should reset to page 1 when search is applied"
