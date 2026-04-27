# MSME Inventory Management Platform

**Product Specification — v1.0**

Manufacturing units · 10–50 workers · Real-time stock visibility

---

## Table of Contents

1. [Overview](#overview)
2. [Roles & RBAC](#roles--rbac)
3. [Data Model](#data-model)
4. [Workflows](#workflows)
5. [Business Rules](#business-rules)
6. [Automations & Notifications](#automations--notifications)
7. [Success Metrics](#success-metrics)

---

## Overview

### Core function

> Give the factory owner a real-time, accurate count of every material and product in the factory — what came in, what was used, and what is ready to go out — without requiring the owner to be physically present or ask anyone.

Every feature in the application exists to support this single goal.

### Context

| Area | Detail |
|---|---|
| **Primary pain point** | Stock movement tracked across three disconnected systems — paper registers, mental tallies, and WhatsApp. Reconciliation happens monthly, after damage is done. |
| **Single point of failure** | All inventory knowledge lives with one store person. When absent, no one else knows current stock position. Business is fragile. |
| **Target segment** | Small manufacturing MSMEs, 10–50 workers, Tier 2 & 3 Indian cities. Owner, one store person, one supervisor. |
| **Reordering today** | Triggered when a bin visibly empties or a supplier calls. Not by data. Results in stockouts or cash locked in excess inventory. |

### MVP Feature Scope

**Must ship (Day 1)**
- Item catalog & supplier master
- Stock inward entry
- Stock outward entry (4 purpose types)
- Finished goods inward entry
- Finished goods dispatch entry
- Real-time current stock view
- Low-stock alerts (in-app + email)
- Material requisition flow
- Role-based access (3 roles)
- Owner dashboard
- Guided onboarding wizard
- PIN-based session persistence
- Audit log (owner view + self-view)
- Confirmation screen on all entries
- Offline entry queue (sync on restore)
- Daily morning summary email

**Phase 2**
- Purchase order creation + PO matching
- Bill of Materials (BOM)
- Production batch tracking
- Stock adjustment approval flow
- Basic reporting (export to Excel)
- Expiry date tracking
- Multi-location support
- Bulk import via Excel
- Customer master
- WhatsApp notifications
- Hindi language support
- GST-aware features
- Self-service data restore

### Technical Constraints

| Constraint | Detail |
|---|---|
| **Device priority** | Mobile-first (staff). Desktop for owner. No native app needed Day 1 — optimised browser experience. |
| **Connectivity** | Must survive slow/intermittent connections. Local queue, background sync. Max 50 queued entries. |
| **Data isolation** | Row-level tenant isolation. Non-sequential tenant IDs. Enforced at DB query layer, not app layer alone. |
| **Pricing target** | ₹few hundred – low thousands/month. 14–30 day free trial, no credit card required. |
| **Scale target** | Up to 500 tenants at launch. Migrate to schema-per-tenant beyond 5,000. |
| **Language** | English MVP. All strings in centralised file for Phase 2 Hindi. UI uses icons + colour for non-literate staff. |

---

## Roles & RBAC

Three roles. No IT admin. No accounts department.

### Owner

**Decision maker · Configuration · Full access**

**Can do:**
- Everything — all stock entries, all reports including cost/valuation in rupees
- Set up and edit item catalog, supplier list, reorder thresholds
- Invite, manage, and deactivate user accounts
- Approve stock adjustments and delete historical records
- View full audit log filtered by user, date, action
- Grant/revoke User Management access to supervisors

**Restrictions:**
- Cannot be deleted by anyone — account closure via support only
- Owner transfer is support-assisted only (no self-service)

**Primary tasks:**
- Review dashboard, approve stock adjustments
- Configure system during onboarding and when catalog changes

---

### Store / Floor Staff

**Most active daily user · Data entry · All movements**

**Can do:**
- Record inward stock, outward issues, finished goods in/out, dispatch
- View current stock balances for all items
- Flag a discrepancy for owner review (not direct edit)
- View own activity history from profile
- Receive and fulfil material requisitions from supervisors

**Cannot do:**
- See cost prices or rupee inventory valuation
- Delete or directly edit any submitted entry
- Add items to catalog or change any configuration
- View other users' activity logs

**Primary tasks:**
- Log every physical stock movement as it happens
- Fulfil supervisor requisitions; flag discrepancies

---

### Supervisor

**Production floor · Requisitions · Consumption**

**Can do:**
- Raise material requisitions (item + quantity)
- Confirm actual material consumption per production run
- View raw material stock relevant to production area
- If granted by owner: add/remove staff, reset staff passwords

**Cannot do:**
- Record inward stock (store staff role only)
- Approve their own requisitions
- See financial data or inventory valuation
- Modify catalog, settings, or other supervisors/owner

**Primary tasks:**
- Request materials via app instead of verbal/WhatsApp
- Confirm production consumption for batch accuracy

---

### Permission Matrix

| Action | Owner | Store Staff | Supervisor |
|---|:---:|:---:|:---:|
| Record inward stock | ✓ | ✓ | ✗ |
| Record outward / issue | ✓ | ✓ | ✗ |
| Record finished goods in/out | ✓ | ✓ | ✗ |
| View current stock balances | ✓ | ✓ | Raw materials only |
| View cost / rupee valuation | ✓ | ✗ | ✗ |
| Delete submitted entry | ✓ | ✗ | ✗ |
| Flag discrepancy | ✓ | ✓ | ✗ |
| Approve stock adjustment | ✓ | ✗ | ✗ |
| Raise material requisition | ✓ | ✗ | ✓ |
| Fulfil material requisition | ✓ | ✓ | ✗ |
| Confirm consumption | ✓ | ✗ | ✓ |
| Item catalog / configuration | ✓ | ✗ | ✗ |
| Manage users (invite/deactivate) | ✓ | ✗ | If owner grants |
| View full audit log | ✓ | ✗ | ✗ |
| View own activity history | ✓ | ✓ | ✓ |
| Dashboard (full) | ✓ | ✗ | ✗ |

---

## Data Model

Row-level tenant isolation. All tables carry `tenant_id`. Non-sequential UUIDs.

### Business

| Field | Type |
|---|---|
| `id` | UUID PK |
| `company_name` | string |
| `address` | text |
| `gstin` | string(15) optional |
| `logo_url` | string optional |
| `created_at` | timestamp |

**Access:** Owner read/write. Read-only for staff (display only).

---

### User

| Field | Type |
|---|---|
| `id` | UUID PK |
| `tenant_id` | FK → Business |
| `name` | string |
| `email` | string unique |
| `mobile` | string optional |
| `role` | enum: owner\|staff\|supervisor |
| `password_hash` | string |
| `um_access_granted` | boolean default false |
| `is_active` | boolean |

**Access:** Owner full CRUD. Staff/supervisor: own record read-only.

---

### Item

| Field | Type |
|---|---|
| `id` | UUID PK |
| `tenant_id` | FK → Business |
| `name` | string |
| `item_code` | string optional |
| `category` | enum: raw_material\|finished_good\|consumable |
| `unit` | string (kg/litre/piece/box/custom) |
| `current_balance` | decimal (computed) |
| `reorder_level` | decimal |
| `is_active` | boolean |

**Access:** Owner CRUD. Staff/supervisor: read-only (no cost fields).

---

### Supplier

| Field | Type |
|---|---|
| `id` | UUID PK |
| `tenant_id` | FK → Business |
| `name` | string |
| `contact_person` | string optional |
| `phone` | string optional |
| `address` | text optional |

**Access:** Owner CRUD. Staff: read (for dropdown selection).

---

### StockTransaction

| Field | Type |
|---|---|
| `id` | UUID PK |
| `tenant_id` | FK → Business |
| `item_id` | FK → Item |
| `user_id` | FK → User (recorder) |
| `type` | enum: inward\|outward\|fg_inward\|dispatch |
| `purpose` | enum: production_issue\|wastage\|dispatch\|other |
| `quantity` | decimal |
| `supplier_id` | FK → Supplier (inward only) |
| `challan_ref` | string optional |
| `customer_name` | string optional (dispatch) |
| `wastage_reason` | string required if wastage |
| `transaction_date` | date |
| `created_at` | timestamp |
| `is_deleted` | boolean default false |

**Access:** Staff create. Owner can delete (soft-delete, logged). No edits — flag-and-correct only.

---

### MaterialRequisition

| Field | Type |
|---|---|
| `id` | UUID PK |
| `tenant_id` | FK → Business |
| `item_id` | FK → Item |
| `raised_by` | FK → User (supervisor) |
| `fulfilled_by` | FK → User nullable |
| `quantity_requested` | decimal |
| `status` | enum: pending\|fulfilled\|cancelled |
| `raised_at` | timestamp |
| `fulfilled_at` | timestamp nullable |

**Access:** Supervisor create. Staff update (fulfil). Owner view all.

---

### StockAdjustment

| Field | Type |
|---|---|
| `id` | UUID PK |
| `tenant_id` | FK → Business |
| `item_id` | FK → Item |
| `flagged_by` | FK → User |
| `system_balance` | decimal (at time of flag) |
| `physical_count` | decimal |
| `reason` | text |
| `status` | enum: pending\|approved\|rejected |
| `reviewed_by` | FK → User (owner) nullable |
| `reviewed_at` | timestamp nullable |

**Access:** Staff create. Owner approve/reject. Audit log records outcome.

---

### AuditLog

| Field | Type |
|---|---|
| `id` | UUID PK |
| `tenant_id` | FK → Business |
| `user_id` | FK → User |
| `action_type` | string (categorised) |
| `entity_type` | string |
| `entity_id` | UUID reference |
| `data_snapshot` | JSON (before/after) |
| `created_at` | timestamp |

**Access:** Owner: full read. Staff/supervisor: own entries only. Never editable or deletable by anyone.

---

### External Integrations — MVP

**Email only.** Transactional email via managed delivery service (no custom mail server). Three email types: user invitation (48hr expiry link), low-stock alert, and daily summary. Sent from platform brand address, not tenant's. WhatsApp deferred to Phase 2. No SMS, no payment gateway, no ERP integration in MVP.

---

## Workflows

### Workflow 1 — Raw material inward

**Trigger:** Supplier truck arrives

1. Store staff opens app → navigates to **Stock In** section
2. Selects **supplier** from dropdown (pre-configured in system)
3. Selects **item** from catalog dropdown
4. Enters **quantity received**, date, and optional challan reference number
5. **Confirmation screen** shows: item, quantity+unit, supplier, date. Staff taps Confirm or Go Back to Edit
6. Entry written to **local queue** immediately. Success shown to user. Syncs to server in background.
7. On successful sync: **item balance updates** in real time. Owner dashboard reflects change instantly.

**Automations:** Auto: balance update on sync · Auto: low-stock check after each balance update · Decision: shortfall noted → flag visible on owner dashboard

**End state:** Item balance reflects new stock. Owner sees update without asking anyone. Entry takes under 2 minutes. No paper register update needed separately.

---

### Workflow 2 — Material requisition & fulfilment

**Trigger:** Production needs material

1. Supervisor checks current stock of required material → navigates to **Raise Requisition**
2. Selects item, enters quantity required, submits
3. **Store staff receives in-app notification** immediately: "Material requested: [item], [qty]"
4. Store staff prepares and physically issues material; records **Stock Outward entry** (purpose: Production Issue) linked to requisition
5. Requisition status → Fulfilled. **Supervisor receives confirmation notification**
6. Item balance decreases by issued quantity. Owner dashboard updates.

**Automations:** Auto: notify store staff on raise · Auto: notify supervisor on fulfilment

**End state:** Material issued, balance updated, both parties confirmed. No WhatsApp message or physical walk needed.

---

### Workflow 3 — Stock adjustment (discrepancy)

**Trigger:** Physical count doesn't match system

1. Store staff finds discrepancy during physical count → taps **Flag Discrepancy** on the item
2. Enters physical count found, selects reason from dropdown, adds notes if needed
3. System captures: system balance at time of flag, physical count, difference, reason, user, timestamp
4. Owner sees **pending adjustment** on dashboard. Reviews: system balance vs physical count, reason, who flagged it.
5. **Owner approves** → balance corrected to physical count. Audit log records approval.
6. OR **Owner rejects** → balance unchanged. Audit log records rejection with reason.

**Automations:** Approval required: owner must act before balance changes

**End state:** Balance corrected (or rejected). Historical data preserved. No direct edit corruption. Audit trail intact.

---

### Workflow 4 — Onboarding (first session)

**Trigger:** Owner creates new account

1. **Step 1 — Business Profile:** Company name (required), logo upload + GSTIN (optional). ~1 min.
2. **Step 2 — Add Your Items:** At least one item required to proceed. Name, unit (dropdown), category (dropdown), reorder level. Pre-populated example editable.
3. **Step 3 — Add Your Suppliers:** At least one supplier required (name + phone). Address optional.
4. **Step 4 — Invite Your Team:** Optional. Owner can skip to test alone. Invites trigger setup emails (48hr link).
5. Land on dashboard. Congratulations message + highlighted shortcut to **Stock In** screen to record first entry.

**Automations:** Auto: setup email sent on invitation · Wizard cannot be skipped (can pause + resume)

**End state:** Owner has completed catalog setup, added supplier, and landed on a live dashboard within 15 minutes. Value is felt immediately.

---

### Workflow 5 — Wastage recording

**Trigger:** Material damaged, expired, or lost

1. Store staff records Stock Outward entry → selects purpose dropdown → chooses **Wastage**
2. **Reason text field becomes mandatory** (e.g. "damaged during handling", "expired material")
3. Confirmation screen. Staff confirms. Balance reduces by wastage quantity.
4. Wastage appears separately tagged in **owner dashboard** and stock movement history.

**Automations:** No approval needed — operational speed priority · Owner reviews wastage patterns in history report

**End state:** Wastage tracked, categorised, and visible to owner. Reason mandatory to prevent label-misuse. No workflow friction added to floor operations.

---

## Business Rules

### Validation Rules

| Rule | Description |
|---|---|
| `GSTIN` | 15-character alphanumeric. Basic format validation only. No GST API call or computation in MVP. |
| `QUANTITY` | Must be a positive number greater than zero. Decimal values permitted (e.g. 2.5 kg). Cannot be negative. |
| `REORDER_LEVEL` | Must be zero or a positive number. Zero means no alert will be triggered for that item. |
| `WASTAGE_REASON` | Mandatory when outward entry purpose = Wastage. Entry cannot be saved without it. Min 3 characters. |
| `PIN` | Exactly 4 numeric digits. Stored in browser local storage on trusted device. Expires if session inactive > 30 days. |
| `INVITE_LINK` | User invitation links expire after 48 hours. Owner can resend from User Management if expired. |
| `UNIT` | Selected from standard dropdown: kg, litre, metre, piece, box, number. Custom unit allowed as free text. |

### Stock Logic

| Rule | Description |
|---|---|
| `BALANCE_CALC` | `current_balance = Σ(all inward quantities) − Σ(all outward quantities)`. Computed on every transaction commit. Atomic write — partial entries never persist. |
| `LOW_STOCK` | Alert fires when: `current_balance < reorder_level` AND `reorder_level > 0`. Checked immediately after every balance update, not at end of day. |
| `OFFLINE_QUEUE` | Max 50 entries in local queue. If exceeded, user is prompted to connect before adding more. Queued entries are not visible to other users or owner until synced. |
| `NO_EDIT` | Submitted entries are immutable. Correction mechanism: flag → owner approval → balance correction applied as a separate corrective transaction. Historical entry preserved unchanged. |
| `SOFT_DELETE` | Owner deletions are soft-deletes only (`is_deleted = true`). Record remains in database. Deletion action logged in audit trail. Balance reversal applied. |

### Approval Chains

| Rule | Description |
|---|---|
| `STOCK_ADJ` | Stock adjustment: staff flags → owner reviews → owner approves → balance corrects. Rejection leaves balance unchanged. Both outcomes logged. |
| `DELETE` | Only owner can delete records. Deletion is logged with timestamp, actor, and the deleted data snapshot. |
| `REQUISITION` | No owner approval needed. Supervisor raises → store staff fulfils. Operational activity between staff. |
| `DAILY_OPS` | Inward, outward, finished goods in/out, dispatch entries: no approval. Applied immediately to balance. |

### Session & Security Rules

| Rule | Description |
|---|---|
| `SESSION` | Full login once per trusted device/browser. PIN unlocks subsequent visits. Session expires after 30 days of inactivity. |
| `DEACTIVATE` | Owner deactivating a user account invalidates all active sessions including any cached PINs immediately. |
| `TENANT_ISO` | Every DB query filtered by `tenant_id` at query layer (not app layer alone). Non-sequential UUID tenant IDs. Zero cross-tenant data leakage permitted. |
| `BACKUP` | Automated daily backup. 30-day retention. Point-in-time recovery within 7 days. Restore is manual support-assisted in MVP. |
| `SUP_UM` | Supervisor granted User Management access can manage staff only — cannot touch other supervisors or owner. Access toggle visible only on supervisor profile, not staff profiles. |

---

## Automations & Notifications

### Notification Matrix

| Event | Recipient | Channel | Timing |
|---|---|---|---|
| Item balance drops below reorder level | Owner | In-app + Email | Immediately on balance update |
| Supervisor raises a material requisition | Store staff | In-app | Immediately on raise |
| Store staff fulfils a requisition | Supervisor | In-app | Immediately on fulfilment |
| New user invited to account | New user | Email | Immediately on invite |
| Daily morning summary | Owner | Email | 8 AM local time daily (suppressed if nothing noteworthy) |

### Daily Morning Summary — Owner Email Contents

- Total items currently below reorder level (count + list of item names)
- Total stock movements recorded yesterday (count by type)
- Pending requisitions not yet fulfilled (count + item names)
- Any unsynced entries flagged if any persist

**Suppression rule:** Email is not sent if no low-stock items, no pending items, and nothing unusual. Prevents owner from ignoring emails due to noise.

### Automatic System Behaviours (no user action required)

- **Balance update:** Item balance recalculates immediately on each synced transaction. No batch jobs, no end-of-day processing.
- **Low-stock check:** Runs after every balance-modifying transaction. If `balance < reorder_level`: alert fires.
- **Offline sync:** Local queue syncs automatically on connection restore. No user action needed. Sync indicator shows pending count.
- **Audit logging:** Every action (stock entry, user management, approval, deletion, login) is logged automatically with timestamp and actor. Cannot be turned off.
- **Session expiry:** Sessions inactive for 30+ days are automatically invalidated. PIN prompts full re-login on expiry.

### Dashboard Real-time Indicators (colour language)

| Colour | Meaning |
|---|---|
| 🟢 Green | Stock level is healthy — at or above reorder level |
| 🟡 Amber | Stock approaching reorder level (within 20% threshold — configurable) |
| 🔴 Red | Stock already below reorder level — alert has fired or is due |

---

## Success Metrics

### User Success

- Stock entry completed in under 2 minutes (target for 90% of entries)
- Onboarding wizard completed in first session by 70%+ of new owners
- 7-day retention: owner logs in at least 3 times in first week
- Entry error rate: <5% of entries flagged for correction after confirmation screen introduced
- Staff adoption: store staff records first entry within 24hr of account creation
- Requisition adoption: % of material issues initiated via app vs verbal (target 80%+ within 30 days)

### Business Impact

- Stockout frequency: reduction in production stoppages due to material unavailability
- Reorder lead time: owner initiates reorder within 24hr of low-stock alert (vs days/weeks on paper)
- Month-end reconciliation time: reduced from hours to minutes (delta reported by owner survey)
- Inventory accuracy: physical count matches system balance within 2% variance at month-end
- Wastage visibility: owner can quantify wastage by item for first time (from zero baseline)

### Operational Efficiency

- WhatsApp stock queries eliminated: owner no longer sends "how much X is left?" messages
- Offline resilience: 0 entries lost due to connectivity drop (all synced from queue)
- Single point of failure: stock position known by any logged-in user, not only store person
- Daily email open rate: >60% (proxy for owner engagement with stock intelligence)

### Product Health (SaaS)

- Trial → paid conversion: target 25–35% of trial accounts who complete onboarding wizard
- Month 3 retention: 70%+ of paying accounts still active
- Support tickets: <5 per 100 active users per month (proxy for UX clarity)
- Page load time: <2s on a 3G connection for all core entry screens
- Uptime: 99.5% availability target. Planned maintenance in off-peak hours (late night IST).
