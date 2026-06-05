# Manual Testing SOP — MSME Inventory Platform
**Edition:** Adversarial / Real-World Stress Test  
**Persona:** Warehouse Supervisor or Admin trying to break the system with realistic, messy data  
**Scope:** Authentication, Team Management, Catalog, Suppliers, Stock Operations, Requisitions, Edge Cases

---

## Phase 1 — Mock Data Dictionary

> Copy-paste these values directly into the UI during testing. Data is intentionally messy to simulate real MSME conditions.

---


### Admin login credentials
Email: owner@example.com
Password: admin123

### 1.1 User Profiles

| Field | User A — Admin/Owner | User B — Supervisor (Edge Case) | User C — Staff (Edge Case) |
|---|---|---|---|
| **Full Name** | `Rajiv Krishnamurthy Venkataraman` | `Dattopant Bhikaji Nimbalkar-Patil` | `Sk. Wasim Akbar` |
| **Email** | `owner@example.com` | `d.nimbalkarpatil@shrigajanan.in` | `sk.wasim.akbar@shrigajanan.in` |
| **Mobile** | `9823456789` | `9876012345` | `9765432100` |
| **Role** | Owner | Supervisor | Staff |
| **Password (for shell activation)** | `admin123` | `Supervisor@9876` | `Staff@4321` |
| **Edge Case Note** | 37-character South Indian name | Hyphenated Marathi surname (common in Pune); 35 chars | Honorific prefix `Sk.` with a period |

**Invalid login credentials to test failure scenarios:**

| Field | Value |
|---|---|
| Wrong email | `nobody@fakeco.com` |
| Correct email, wrong password | `owner@example.com` / `wrongpass99` |
| Empty password | `owner@example.com` / *(leave blank)* |
| SQL injection attempt | `owner@example.com` / `' OR '1'='1` |

---

### 1.2 Vendor / Supplier Directory

#### Supplier 1 — Long Company Name + Special Characters

| Field | Value |
|---|---|
| **Company Name** | `Mahalaxmi Ispat & Alloys Pvt. Ltd. (Formerly Shri Ram Steel Udyog)` |
| **Contact Person** | `Chandrakant Marotrao Bhosale` |
| **Phone** | `9823100001` |
| **Email** | `chandrakant@mahalaxmiispat.com` |
| **GSTIN** | `27AACCS4567K1ZP` |
| **Address** | `Shed No. 14-B, MIDC Industrial Area Phase-II, Bhosari, Pune – 411 026 (Near Bhosari Police Station, Opp. D-Mart Warehouse Gate)` |
| **Edge Case** | 68-char name with `&`, `.`, and parentheses; multi-line address with special dash `–` |

#### Supplier 2 — Very Long Address with Highway Reference

| Field | Value |
|---|---|
| **Company Name** | `JSW Steel Coated Products Limited — Pune Dist. Centre` |
| **Contact Person** | `Ashwin K. Iyer` |
| **Phone** | `9912345678` |
| **Email** | `ashwin.iyer@jswpune.co.in` |
| **GSTIN** | `27AABCJ8901M1ZW` |
| **Address** | `Plot No. 7, Gat No. 42/A, Near Urse Phata, Pune–Mumbai Highway NH-48, Maval Taluka, Pune District – 410 506, Maharashtra` |
| **Edge Case** | Address contains `/`, `–`, `-`, and a national highway number |

#### Supplier 3 — Numeric/Alphanumeric Complex Address

| Field | Value |
|---|---|
| **Company Name** | `Nirmaan Building Materials & Hardware Traders` |
| **Contact Person** | `Ranjeet Singh Chhabra` |
| **Phone** | `9011234567` |
| **Email** | `nirmaan.traders@gmail.com` |
| **GSTIN** | `27AACCN2345G1ZT` |
| **Address** | `Gala No. 21 & 22, Dattaguru Co-op. Hsg. Society (CHS), Old Pune–Mumbai Road, Pimpri-Chinchwad, Pune – 411 018` |
| **Edge Case** | `Co-op.` abbreviation with period, `Hsg.`, `CHS` in brackets, two gala numbers |

---

### 1.3 Inventory Items (SKUs)

| # | Item Name | Code | Category | Unit | Reorder Level | Starting Balance | Edge Case |
|---|---|---|---|---|---|---|---|
| 1 | `TMT Steel Bars 12mm Fe-500D Grade IS:1786` | `RM-TMT-12` | Raw Material | `kg` | `5000` | `50000` | 43-char name; colon in Indian grade standard; massive quantity |
| 2 | `53 Grade OPC Cement — Ultratech/ACC (50kg Bags)` | `RM-CEM-53` | Raw Material | `bags` | `500` | `2000` | Em dash `—`, slash `/`, parentheses in name; bulk unit "bags" |
| 3 | `AAC Lightweight Blocks 600×200×100mm (Autoclaved)` | `RM-AAC-01` | Raw Material | `pieces` | `1000` | `0` | **Zero stock** edge case; `×` character (multiplication sign) in name |
| 4 | `Portland Pozzolana Cement (PPC) Blended Bulk` | `FG-PPC-01` | Finished Good | `MT` | `5` | `12.5` | Decimal quantity (metric tonnes); acronym in name |
| 5 | `M-Sand (Manufactured Sand) IS 383 Zone-II Fine` | `RM-SND-M2` | Raw Material | `CFT` | `2000` | `15000` | Hyphen in code; zone designation with roman numerals |

---

### 1.4 Requisitions / Operations Test Data

#### Requisition R-01 — Standard Single-Item Request

| Field | Value |
|---|---|
| **Raised By** | Supervisor (Dattopant Nimbalkar-Patil) |
| **Item** | `TMT Steel Bars 12mm Fe-500D Grade IS:1786` |
| **Quantity Requested** | `1200` kg |
| **Urgency Note** | `Required for foundation pour of Block-C by Thursday. Site engineer has confirmed delay if not issued by 3 PM.` |

#### Requisition R-02 — Request Exceeding Available Stock (Validation Test)

| Field | Value |
|---|---|
| **Item** | `53 Grade OPC Cement — Ultratech/ACC (50kg Bags)` |
| **Quantity Requested** | `9999` bags *(current balance: 2000)* |
| **Purpose** | To trigger the "insufficient stock" validation on the stock-out form |

#### Requisition R-03 — Zero-Stock Item Request (Edge Case)

| Field | Value |
|---|---|
| **Item** | `AAC Lightweight Blocks 600×200×100mm (Autoclaved)` |
| **Quantity Requested** | `500` pieces *(current balance: 0)* |
| **Purpose** | To test behavior when a requisition is raised for an item with no stock |

#### Invalid Inputs for Form Validation

| Field | Invalid Value | What It Tests |
|---|---|---|
| Quantity | `abc` | Letters in numeric-only field |
| Quantity | `-50` | Negative number |
| Quantity | `0` | Zero quantity |
| Quantity | `999999999` | Overflow / absurdly large number |
| Quantity | `12.999999` | Many decimal places |
| Challan Ref | *(leave blank)* | Optional field behavior |
| Challan Ref | `CH/2024/MIDC/BHOSARI/TMT-12/LOT-003-B` | Long alphanumeric with slashes |

---

## Phase 2 — Testing Journeys

> Each journey is self-contained. Run them sequentially for a full regression, or individually to target a specific area. **Expected Result** describes what a correct UI should show.

---

## Journey 1 — Authentication & Team Management

**Goal:** Verify login failures, throttling behavior, invite flow, role restrictions, deactivation auto-logout, and user deletion.

---

### Step 1.1 — Attempt Login with Wrong Password

1. Open `http://localhost:5173` in a fresh private/incognito window
2. Enter:
   - **Identifier:** `owner@example.com`
   - **Password:** `wrongpass99`
3. Click **Sign in**

**Expected:** Red error banner — "Invalid credentials." Login form remains visible; no redirect occurs.

---

### Step 1.2 — SQL Injection Attempt on Login

1. Enter:
   - **Identifier:** `owner@example.com`
   - **Password:** `' OR '1'='1`
2. Click **Sign in**

**Expected:** Same "Invalid credentials." error. No crash, no Django exception page, no 500 error. The app treats it as a failed login, not a code execution path.

---

### Step 1.3 — Blank Password Submission

1. Enter the correct email but leave the **Password** field completely empty
2. Click **Sign in**

**Expected:** HTML5 `required` validation fires (browser tooltip) before the API is even called. No network request is made.

---

### Step 1.4 — Throttle Test (5 Rapid Failures)

1. Submit wrong credentials 5 times in quick succession (less than 60 seconds total)
2. On the 6th attempt (still wrong credentials):

**Expected:** API returns `429 Too Many Requests`. The error banner shows a rate-limit message. The Sign In button may be temporarily disabled. *(Note: throttle is per-IP at 5/min)*

---

### Step 1.5 — Successful Login as Owner

1. Enter:
   - **Identifier:** `owner@example.com`
   - **Password:** `admin123`
2. Click **Sign in**

**Expected:** Redirected to `/dashboard` (or `/onboarding` if first run). Owner sidebar is visible with all sections.

---

### Step 1.6 — Navigate to `/login` While Authenticated

1. While logged in as owner, manually type `http://localhost:5173/login` in the address bar and press Enter

**Expected:** The app immediately redirects back to `/dashboard`. The login page is not shown to an already-authenticated user. *(SR1 fix — PublicOnlyRoute)*

---

### Step 1.7 — Invite a Supervisor with a Long Hyphenated Name

1. Navigate to `/users`
2. Click **+ Invite**
3. Fill in:
   - **Name:** `Dattopant Bhikaji Nimbalkar-Patil` *(35 chars, hyphenated)*
   - **Email:** `d.nimbalkarpatil@shrigajanan.in`
   - **Role:** `Supervisor`
4. Click **Create Invite Link**

**Expected:**
- User row appears in the table with status `Inactive`
- Full name `Dattopant Bhikaji Nimbalkar-Patil` renders without truncation or overflow in the Name column
- No `invite_token` value is visible anywhere in the UI (only a `has_pending_invite: true` boolean indicator) *(CS1 fix)*
- An invite link / reset-password token is visible or copyable in the Actions column

---

### Step 1.8 — Activate Supervisor via Shell

Since email delivery requires SMTP config, activate the account directly:

```bash
cd e:/MCCIA/inv/backend
.\venv\Scripts\Activate.ps1
python manage.py shell
```

```python
from apps.users.models import User
sup = User.objects.get(email='d.nimbalkarpatil@shrigajanan.in')
sup.set_password('Supervisor@9876')
sup.is_active = True
sup.force_password_change = False
sup.save()
exit()
```

---

### Step 1.9 — Invite Staff with Honorific Prefix Name

1. Click **+ Invite** again
2. Fill in:
   - **Name:** `Sk. Wasim Akbar` *(period in first token)*
   - **Email:** `sk.wasim.akbar@shrigajanan.in`
   - **Role:** `Staff`
3. Submit

**Expected:** User created. Name renders correctly with the period — no stripping of `Sk.` or truncation.

Activate via shell:

```python
staff = User.objects.get(email='sk.wasim.akbar@shrigajanan.in')
staff.set_password('Staff@4321')
staff.is_active = True
staff.force_password_change = False
staff.save()
```

---

### Step 1.10 — Deactivation Auto-Logout (Security Flow)

1. Open a **second browser window** (not incognito) and log in as the Staff user:
   - **Email:** `sk.wasim.akbar@shrigajanan.in`
   - **Password:** `Staff@4321`
2. Leave the Staff window on `/stock/in` (an active protected page)
3. Switch back to the **Owner window**
4. Navigate to `/users`, find `Sk. Wasim Akbar`
5. Click **Deactivate** → confirm the dialog

**Expected (within 15 seconds in the Staff window):**
- The Staff window is automatically redirected to `/login`
- A modal popup appears:
  > **Account Deactivated**  
  > Your account was deactivated by **[Owner name]** (Owner). Contact them to regain access.
- The popup has an **OK** button and auto-closes after 30 seconds
- **Verify:** Trying to log back in as the deactivated staff user shows "Account is deactivated. Contact the owner."

---

### Step 1.11 — Reactivate and Verify

1. As Owner, find `Sk. Wasim Akbar` in `/users` (row appears dimmed)
2. Click **Activate** → confirm
3. **Expected:** Status returns to `Active`. Staff can log in again without any shell intervention.

---

### Step 1.12 — Delete a User

1. Log out the Staff user from their window (or close it)
2. As Owner in `/users`, find `Sk. Wasim Akbar`
3. Click **Delete** → confirm the dialog

**Expected:** Row disappears from the table. Navigating away and back confirms the user is permanently removed. *(If the app uses soft-delete, confirm the row is hidden from the list.)*

---

### Step 1.13 — Verify Supervisor Cannot Invite Supervisor

1. Log in as `Dattopant Nimbalkar-Patil` (Supervisor) in a private window
2. As Owner, grant Team Access: navigate to `/users` → find the supervisor → click **Team Access** toggle → confirm `Granted`
3. In the Supervisor window, navigate to `/users` → click **+ Invite**
4. **Expected:** The **Role** dropdown (or field) shows only `Staff` and cannot be changed to `Supervisor`. If the field is a dropdown, `Supervisor` option is absent.
5. Fill in any name + email, select `Staff`, submit
6. **Expected:** Staff invite succeeds. No 403 error.
7. Now try forcing the role via browser DevTools: open Network tab, find the invite request, replay it with `"role": "supervisor"` in the body

**Expected:** Backend returns `403 Forbidden` — "Supervisors with UM access can only invite staff users."

---

## Journey 2 — Catalog & Supplier Management

**Goal:** Verify that long names, special characters, massive quantities, and zero-stock items display correctly in tables without layout breaks.

---

### Step 2.1 — Add Supplier with 68-Character Name

1. As Owner, navigate to `/suppliers`
2. Click **+ Add Supplier**
3. Fill in:
   - **Company Name:** `Mahalaxmi Ispat & Alloys Pvt. Ltd. (Formerly Shri Ram Steel Udyog)`
   - **Contact Person:** `Chandrakant Marotrao Bhosale`
   - **Phone:** `9823100001`
   - **GSTIN:** `27AACCS4567K1ZP`
   - **Address:** `Shed No. 14-B, MIDC Industrial Area Phase-II, Bhosari, Pune – 411 026 (Near Bhosari Police Station, Opp. D-Mart Warehouse Gate)`
4. Click **Save**

**Expected:**
- Supplier saved without error
- In the suppliers table, the long company name wraps or truncates gracefully — it does NOT push other columns off-screen or cause horizontal scrollbar on the entire page
- Table remains horizontally scrollable (`overflow-x-auto`) if columns overflow; the page itself does not break layout

---

### Step 2.2 — Add Second and Third Suppliers

Repeat for Supplier 2 and Supplier 3 from the mock data dictionary. After adding all three, check:

**Expected:**
- All 3 supplier rows visible
- The `—` (em dash) in `JSW Steel Coated Products Limited — Pune Dist. Centre` renders as a dash, not as `â€"` (encoding artifact)
- The `×` in any cell (if applicable) renders correctly

---

### Step 2.3 — Add Item with Massive Quantity Reference (50,000 kg)

1. Navigate to `/items`
2. Click **+ Add Item**
3. Fill in:
   - **Name:** `TMT Steel Bars 12mm Fe-500D Grade IS:1786`
   - **Code:** `RM-TMT-12`
   - **Category:** `Raw Material`
   - **Unit:** `kg`
   - **Reorder Level:** `5000`
4. Click **Save**

**Expected:** Item created. Balance shows `0` (no stock added yet). Reorder Level `5000` renders correctly in its column without clipping.

---

### Step 2.4 — Add Item with Special Characters (×, —) in Name

1. Click **+ Add Item**
2. Fill in:
   - **Name:** `AAC Lightweight Blocks 600×200×100mm (Autoclaved)`
   - **Code:** `RM-AAC-01`
   - **Category:** `Raw Material`
   - **Unit:** `pieces`
   - **Reorder Level:** `1000`
3. Click **Save**

**Expected:**
- Item saved. The `×` characters render correctly in the items list — not as `Ã—` or `×` (HTML entity artifacts)
- Name column does not overflow its container
- Stock badge shows **Low** (red) since balance is 0

---

### Step 2.5 — Add Remaining Items

Add all 5 items from the mock data dictionary. After adding all:

**Expected state of `/items`:**
- 5 items visible in the table
- TMT Steel Bars: 0 kg, reorder 5000 → **Low** badge (red)
- OPC Cement: 0 bags, reorder 500 → **Low** badge (red)
- AAC Blocks: 0 pieces, reorder 1000 → **Low** badge (red)
- PPC Cement: 0 MT, reorder 5 → **Low** badge (red)
- M-Sand: 0 CFT, reorder 2000 → **Low** badge (red)

---

### Step 2.6 — Search and Filter Stress Test

1. In the search box on `/items`, type: `cement`
2. **Expected:** Only `53 Grade OPC Cement` and `Portland Pozzolana Cement` rows remain visible. `TMT`, `AAC`, and `M-Sand` are hidden.
3. Clear search. Filter by category `Finished Good`
4. **Expected:** Only `Portland Pozzolana Cement (PPC) Blended Bulk` is shown.
5. Change filter to `Raw Material`
6. **Expected:** 4 items shown. `PPC Cement (Finished Good)` hidden.
7. Type `600` in search box while `Raw Material` filter is active
8. **Expected:** Only `AAC Lightweight Blocks 600×200×100mm` shown — search runs through category filter, not instead of it.

---

### Step 2.7 — Edit GSTIN Validation

1. Click edit on `Mahalaxmi Ispat & Alloys Pvt. Ltd.`
2. Change GSTIN to `INVALID-GSTIN`
3. Click **Save**

**Expected:** Validation error — "Invalid GSTIN format." or similar. The supplier is NOT updated. Field is highlighted in red.

4. Correct the GSTIN back to `27AACCS4567K1ZP` and save.
5. **Expected:** Saved successfully.

---

### Step 2.8 — Pagination Check

> *(Relevant if you have 20+ items; use this if you add test items in bulk)*

1. If fewer than 20 items exist, add 16 more dummy items (any name)
2. Navigate to `/items`
3. **Expected:** First 20 items visible. Pagination controls appear at the bottom (Page 1 of 2, Next button)
4. Click **Next**
5. **Expected:** Next set of items loads. Page indicator updates.
6. Use search to filter — **Expected:** Pagination resets to page 1, count reflects filtered results

---

## Journey 3 — Operations Flow (Stock In & Requisitions)

**Goal:** Verify the full stock-in → requisition → fulfil cycle with form validations (type errors, overflow, insufficient stock).

---

### Step 3.1 — Stock In: Enter Massive Quantity (50,000 kg)

Log in as Staff (`sk.wasim.akbar@shrigajanan.in` / `Staff@4321`) in a private window.

1. Navigate to `/stock/in`
2. Fill in:
   - **Item:** `TMT Steel Bars 12mm Fe-500D Grade IS:1786` *(use the searchable dropdown — type "TMT" to filter)*
   - **Quantity:** `50000`
   - **Supplier:** `Mahalaxmi Ispat & Alloys Pvt. Ltd.` *(type "Mahalaxmi" to filter)*
   - **Challan Ref:** `CH/2024/MIDC/BHOSARI/TMT-12/LOT-003-B`
   - **Date:** Today's date
3. Click **Review Entry**

**Expected:**
- Confirmation screen appears showing all details
- `50,000` renders correctly — no truncation, no scientific notation (`5e+4`)
- Long challan reference displays fully
- Long supplier name wraps or truncates cleanly on the confirmation card

4. Click **Confirm & Submit**

**Expected:** "Stock updated." success message. Form resets to empty state.

---

### Step 3.2 — Stock In: Letters in Quantity Field

1. Navigate to `/stock/in`
2. Select any item
3. In **Quantity**, type: `abc`
4. Try to click **Review Entry**

**Expected:** The field is of type `number` — browser prevents non-numeric input. If the browser still allows text (via paste), the form should show a validation error and NOT proceed to the review screen.

---

### Step 3.3 — Stock In: Negative Quantity

1. In **Quantity**, type: `-50`
2. Click **Review Entry**

**Expected:** Validation error — "Quantity must be greater than 0." or similar. No review screen appears.

---

### Step 3.4 — Stock In: Zero Quantity

1. In **Quantity**, type: `0`
2. Click **Review Entry**

**Expected:** Same validation error. Zero is not a valid quantity for a stock transaction.

---

### Step 3.5 — Stock In: Add Remaining Starting Balances

Complete stock-in entries for the remaining items (use reasonable quantities to test the flow):

| Item | Quantity | Supplier | Challan |
|---|---|---|---|
| `53 Grade OPC Cement — Ultratech/ACC (50kg Bags)` | `2000` | `Nirmaan Building Materials & Hardware Traders` | `CH-2024-CEM-001` |
| `Portland Pozzolana Cement (PPC) Blended Bulk` | `12.5` | `Nirmaan Building Materials & Hardware Traders` | `CH-2024-PPC-001` |
| `M-Sand (Manufactured Sand) IS 383 Zone-II Fine` | `15000` | `JSW Steel Coated Products Limited — Pune Dist. Centre` | `CH-2024-SND-001` |

> AAC Blocks intentionally stays at 0 stock (edge case for Journey 4).

---

### Step 3.6 — Verify Balances on Current Stock

1. Navigate to `/stock/current`
2. **Expected balances:**
   - TMT Steel Bars 12mm: **50,000 kg** — renders as a large number without layout break
   - OPC Cement: **2,000 bags**
   - AAC Blocks: **0 pieces** — stock badge shows **Low** (red)
   - PPC Cement: **12.5 MT** — decimal renders correctly
   - M-Sand: **15,000 CFT**

---

### Step 3.7 — Stock Out: Attempt to Overdraw

1. Navigate to `/stock/out`
2. Fill in:
   - **Item:** `53 Grade OPC Cement — Ultratech/ACC (50kg Bags)` *(balance: 2000)*
   - **Quantity:** `9999`
3. **Expected:** As soon as the quantity exceeds the balance, the form shows a validation error inline — "Insufficient stock. Current balance: 2,000 bags." The **Review Entry** button remains disabled or the error appears on attempt to proceed.
4. Change Quantity to `500` and complete the stock out
5. **Expected:** Success. OPC Cement balance drops to 1,500.

---

### Step 3.8 — Raise Requisition: Standard Flow

Log in as Supervisor (`d.nimbalkarpatil@shrigajanan.in` / `Supervisor@9876`) in a separate window.

1. Navigate to `/requisitions/raise`
2. Fill in:
   - **Material:** `TMT Steel Bars 12mm Fe-500D Grade IS:1786`
   - **Quantity:** `1200`
   - **Note (if field exists):** `Required for foundation pour of Block-C by Thursday. Site engineer has confirmed delay if not issued by 3 PM.`
3. Click **Raise Request**

**Expected:** "Request raised. Store team notified." — or similar success message. Supervisor is redirected or the form resets.

---

### Step 3.9 — Raise Requisition for Zero-Stock Item

1. Still as Supervisor, navigate to `/requisitions/raise`
2. Select: **Material:** `AAC Lightweight Blocks 600×200×100mm (Autoclaved)` *(balance: 0)*
3. **Quantity:** `500`
4. Click **Raise Request**

**Expected:** Requisition is raised successfully — the system allows raising a request regardless of current stock (it's a request, not a withdrawal). No error. The raised status appears as **Pending**.

---

### Step 3.10 — Owner Fulfils the Requisition

Switch to Owner window:

1. Navigate to `/requisitions`
2. **Expected:** Both requisitions visible — TMT (1,200 kg) and AAC Blocks (500 pieces), both **Pending**
3. Click **Fulfil** on the TMT requisition (the 1,200 kg one)
4. Confirm the dialog

**Expected:**
- Status changes to **Issued**
- A corresponding stock-out transaction is logged (visible in `/audit-log`)
- TMT balance drops from 50,000 to 48,800

5. Click **Fulfil** on the AAC Blocks requisition (balance: 0)
6. **Expected:** The system should either:
   - Prevent fulfilment with an error — "Insufficient stock to fulfil this requisition" *(if validation exists)*
   - OR allow it and let the balance go negative, which is a bug to note

---

### Step 3.11 — Supervisor Views and Cancels a Pending Request

1. As Supervisor, navigate to `/requisitions/mine`
2. **Expected:** Both raised requests visible (TMT now shows **Issued**, AAC shows **Pending**)
3. Click **Cancel** on the AAC Blocks request
4. Confirm the cancel dialog

**Expected:** Status badge changes to **Cancelled**. No stock transaction is created.

---

## Journey 4 — Destructive Actions & Edge Cases

**Goal:** Test behavior when the system is pushed into ambiguous or destructive states — linked data deletion, network interruptions, and rapid UI interactions.

---

### Step 4.1 — Attempt to Delete an Item with a Pending Requisition

> **Setup:** Ensure at least one requisition with status **Pending** exists for `M-Sand (Manufactured Sand)`. Raise one now if needed.

1. As Owner, navigate to `/items`
2. Find `M-Sand (Manufactured Sand) IS 383 Zone-II Fine`
3. Click the **Delete** icon → confirm the dialog

**Observe:**
- Does the app allow the deletion? (The item is soft-deleted — `is_active = False`)
- If deleted: navigate to `/requisitions` — **Expected:** the pending M-Sand requisition still exists in the list. Does it show the item name correctly, or does it show blank/broken?
- If prevented: **Expected:** Error — "Cannot delete item with active requisitions." (This would be the ideal UX; note if absent)

**Note any discrepancy** between what the user sees and what the data state is. This is a data integrity test, not a pure pass/fail.

---

### Step 4.2 — Navigate to PIN Page Directly Without a Session

1. Log out completely (click Logout in the sidebar)
2. Manually type `http://localhost:5173/pin` in the address bar and press Enter

**Expected (SR4 + SR1 fix):**
- If no PIN is stored in `localStorage`: redirect to `/login` (guard fires)
- If a PIN hash IS stored in `localStorage` (from a previous login): PIN entry screen shows with the last known username, or shows gracefully without a name crash

**To clear the PIN for this test:** Open DevTools → Application → Local Storage → remove `msme_pin_hash`

---

### Step 4.3 — Session Expiry with PIN Set (Re-login via PIN)

> **Setup:** Log in normally, set a PIN when prompted (or via DevTools console: `import('/src/utils/pin.js').then(m => m.setPin('1234'))`), then log out.

1. Log out. Observe the redirect — you should land at `/pin` (not `/login`) since a PIN hash is in localStorage *(SR2 fix)*
2. Enter `9999` (wrong PIN)
3. **Expected:** "Incorrect PIN" error. Input clears.
4. Enter `1234` (correct PIN)
5. **Expected:** Logged back in; redirected to role-appropriate home without re-entering the full password.

---

### Step 4.4 — Simulate Network Drop Mid-Submission (Offline Queue)

1. Log in as Staff
2. Navigate to `/stock/in`
3. Open DevTools → Network tab → select **Offline**
4. Fill in:
   - **Item:** `TMT Steel Bars 12mm Fe-500D Grade IS:1786`
   - **Quantity:** `500`
   - **Supplier:** `Mahalaxmi Ispat & Alloys Pvt. Ltd.`
   - **Challan Ref:** `CH-OFFLINE-TEST-001`
5. Click **Review Entry** → **Confirm & Submit**

**Expected:**
- Entry is queued locally (stored in `localStorage` under `msme_offline_queue`)
- A "queued" or "saved offline" message appears
- The queue badge in the header/footer shows count `1`

6. Click the queue badge — **Expected:** A panel opens listing the pending entry with Remove and Sync Now options
7. Switch Network back to **Online**
8. **Expected:** Queue syncs automatically within seconds. Badge disappears. Check `/my-activity` — the offline entry appears as a submitted transaction.

---

### Step 4.5 — Rapid Double-Click on Submit Button

1. Navigate to `/stock/in`
2. Fill in valid data (item, quantity, supplier)
3. Click **Review Entry** to reach the confirmation screen
4. Click **Confirm & Submit** twice as fast as possible (double-click)

**Expected:** Only **one** stock transaction is created. The button should be disabled immediately after the first click (loading state). Check `/stock/current` — balance changed by the quantity exactly once, not twice.

---

### Step 4.6 — Browser Back Button After Submission

1. Submit a valid stock-in transaction (reach the success state)
2. Press the browser **Back** button

**Expected:**
- The browser navigates back to the stock-in form
- The form is **empty** (previous inputs are cleared)
- The form does NOT show a "confirm resubmission" browser dialog
- No duplicate transaction is created from pressing Back

---

### Step 4.7 — Simultaneous Sessions: Data Consistency

1. Open the Owner account in **Chrome** and Staff in **Firefox** (two different browsers)
2. Both navigate to `/stock/current` — note the current TMT balance
3. In Staff (Firefox): submit a Stock Out of 100 kg TMT
4. In Owner (Chrome): **without refreshing**, note the displayed balance

**Expected:**
- The Owner's `/stock/current` page eventually shows the updated balance (on next load or refresh)
- The Owner's `/dashboard` auto-refreshes every 30 seconds and shows the updated balance without manual reload

---

### Step 4.8 — Large Quantity in Adjustment Flow

1. As Staff, navigate to `/adjustments/flag` (Report Discrepancy)
2. Select `TMT Steel Bars 12mm Fe-500D Grade IS:1786`
3. **Expected:** The dropdown label shows the item name with its current system balance — e.g., `TMT Steel Bars 12mm Fe-500D Grade IS:1786 (system: 48,800.000 kg)`
4. Enter **Physical Count:** `0`
5. Enter **Reason:** `Entire TMT batch was found damaged and quarantined. Emergency count verified by site manager Chandrakant Bhosale on 2024-03-15.`
6. Submit

**Expected:** Discrepancy reported successfully. Difference shown as `-48,800` — a large negative number. This should not cause a display overflow in the Owner's Adjustments view.

7. As Owner, navigate to `/adjustments`
8. **Expected:** The adjustment card shows:
   - System Balance: `48,800.000 kg`
   - Physical Count: `0.000 kg`
   - Difference: `-48,800.000` (in warning/danger color)
   - Long reason text wraps correctly within the card — no horizontal overflow

9. Click **Reject** (do not approve this destructive adjustment — it's a test)
10. **Expected:** Status changes to **Rejected**. Balance unchanged.

---

### Step 4.9 — Deactivation Notice Staleness (UX6 Fix)

1. As Owner, deactivate `Dattopant Nimbalkar-Patil` (Supervisor) while they are logged in
2. The supervisor's session is terminated — they see the deactivation notice on `/login`
3. **Do not click OK.** Leave the deactivation popup visible for more than 5 minutes
4. After 5+ minutes, refresh the page (or navigate away and back to `/login`)

**Expected:** The stale deactivation notice is **not re-shown**. The `created_at` timestamp in sessionStorage was set when the notice was generated; on re-mount, notices older than 5 minutes are discarded silently. *(UX6 fix)*

---

### Step 4.10 — Admin Password Reset Token Expiry

> Tests the CS2 fix: admin-generated reset tokens expire in 2 hours (not 48 hours).

1. As Owner, navigate to `/users`, find `Sk. Wasim Akbar` (Staff)
2. Click **Reset Password** → copy the generated token/link
3. **Do NOT use it now.** Note the current time.
4. *(For testing purposes only — skip waiting 2 hours):* Manually tamper with the token timestamp. In Django shell:

```python
from django.core import signing
# Decode the token, note the user_id and pw_hash
# Re-sign with a 7200-second-old timestamp (simulate expiry)
import time
old_token = "paste_token_here"
data = signing.loads(old_token, salt='admin-password-reset', max_age=9999999)
# Now wait for a real test: try using a legitimate 2h-expired token
```

5. After token expiry, attempt to use it at `/reset-password?token=<token>`
6. **Expected:** "Reset link has expired." error. The user must request a new reset from the Owner.
7. **Verify:** A user-self-service token (from Forgot Password flow) still works for up to 48 hours — it uses a separate salt (`password-reset`) with the longer lifetime.

---

## Post-Journey Verification Checklist

After completing all 4 journeys, run this quick checklist to confirm the system is in a consistent state:

| Check | Pass Criteria |
|---|---|
| `/items` table renders without horizontal scroll at 1366×768 viewport | No layout breakage with long item names |
| `/suppliers` table renders 3 suppliers with long company names cleanly | Name column wraps, not overflows the page |
| `/stock/current` shows TMT balance as a 5-digit number correctly | `48,800.000 kg` or similar — not `4.88e4` |
| Offline queue is empty after all transactions | `msme_offline_queue` in localStorage is `[]` or absent |
| No "Pending" adjustments remain in `/adjustments` | All test adjustments approved or rejected |
| No "Pending" requisitions remain in `/requisitions` | All test requisitions fulfilled or cancelled |
| Activity log (`/audit-log`) has entries for every action taken | No silent failures |
| `deactivation_notice` key is absent from `sessionStorage` | Stale notice cleared after 5 minutes |
| Logging in as a deactivated user shows correct error message | "Account is deactivated." |
| All 3 supplier rows visible in `/suppliers` | No silent delete or duplication |

---

## Quick Reference: Known Edge Cases to Watch For

| Scenario | What to Check | Why It Matters |
|---|---|---|
| `×` character in AAC Blocks name | Renders as `×`, not `Ã—` or `&times;` | UTF-8 encoding in DB → browser |
| `–` (en dash) in supplier names | Renders as `–`, not `â€"` | Same encoding concern |
| 50,000 in numeric cells | Renders as `50000` or `50,000`; no `5e+4` | JS `Number.toLocaleString` behavior |
| `12.5 MT` decimal quantity | Shows `.5` portion; not rounded to `12` | Float handling in serializer |
| 68-char supplier name in table | Wraps within its column; no horizontal bleed | CSS `overflow-wrap: break-word` needed |
| `Sk.` in username | Renders with period; not stripped or errored | Backend/frontend `trim()` behavior |
| Hyphen in `Nimbalkar-Patil` | Renders with hyphen; not treated as minus sign | HTML rendering of `-` in text nodes |
| Empty challan ref field | Accepted as optional; no required-field error | Backend: `blank=True, null=True` |
| Zero-stock item in stock-out dropdown | Shows item with `(balance: 0.000 pieces)` label | SearchableSelect label construction |
| Rapid double-submit | Only one transaction created | Button disabled state on first click |
