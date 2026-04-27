# Pre-Development Framework Analysis
## MSME Inventory Management SaaS Platform

---

## 1. CORE BUSINESS NEED

**Primary Problem Being Solved**

Small manufacturing MSMEs (10–50 workers) operate with no live visibility into inventory. Raw material receipts, production-floor consumption, and finished goods dispatch are each tracked in isolation — on paper registers, basic Excel sheets, or not at all. Reconciliation happens monthly, by which time overstock or stockouts have already caused damage. Decision-making relies on gut feel, WhatsApp messages asking staff to physically check shelves, and a single person's memory.

**Main App Purpose**

Give the factory owner real-time, accurate visibility into every stock movement — what came in, what was consumed, and what was dispatched — without requiring their physical presence or manual follow-up.

**Current Process & Pain Points**

- Supplier deliveries are logged informally; most purchase orders are verbal or over WhatsApp, with the supplier's delivery challan being the first formal document.
- Material issues to the production floor are verbal requests, often unrecorded or approximated by end of day.
- Finished goods counts happen at shift-end on whiteboards or in notebooks.
- Month-end reconciliation involves physical stock counts, discrepancies with registers, and unresolvable gaps accepted as "normal."
- Reordering is reactive — triggered when a bin visibly empties or a supplier calls, not by system data.
- All inventory knowledge resides with the store person. If they are absent, no one else knows the current position. This is explicitly identified as a single point of failure.

---

## 2. USERS & ROLES

**Owner**

The owner is primarily a consumer of information, not a data-entry operator. They configure the system at setup and make decisions based on dashboards and alerts thereafter.

- *Responsibilities:* Setting up the item catalog, supplier list, and user accounts; setting reorder thresholds; viewing dashboards, reports, and valuation data; approving stock adjustments and deletions; managing system-wide settings.
- *Permissions:* Full access to everything, including cost prices, rupee valuation, historical record deletion, and user management.
- *Pain points:* No real-time stock visibility; forced to ask staff over WhatsApp for basic status updates; month-end reconciliation is time-consuming and inaccurate; business is fragile when key staff are absent.

**Store / Floor Staff**

The most active daily user. Every physical movement of goods passes through this role and must be logged at the time it happens.

- *Responsibilities:* Recording inward stock from suppliers; recording material issued to production; recording finished goods returned from production; recording dispatch to customers; viewing current stock levels.
- *Permissions:* Can record all four types of stock movements; can view current balances. Cannot see cost prices or inventory valuation in monetary terms; cannot delete or edit submitted entries (can only flag for owner correction); cannot add items to the catalog or change configuration; cannot view other users' activity logs.
- *Pain points:* Currently maintaining paper registers or approximating entries; no structured way to flag discrepancies without creating accounting complexity.

**Supervisor**

Operates on the production floor, bridging production needs and the store.

- *Responsibilities:* Raising material requisitions for production needs; confirming actual material consumption against a production run; viewing raw material stock levels relevant to their area.
- *Permissions:* Can raise requisitions and confirm consumption; can view raw material stock. Cannot record inward stock; cannot approve their own requisitions; cannot see financial data; cannot modify the catalog or settings. Can be granted limited User Management access by the owner (add/remove staff, reset passwords — excluding other supervisors or the owner).
- *Pain points:* Currently requesting materials verbally or over WhatsApp with no structured tracking or confirmation.

---

## 3. KEY WORKFLOWS

**Primary Workflow Described in Full: Raw Material Inward**

1. Supplier truck arrives with goods and a paper delivery challan.
2. Store staff opens the app on mobile and navigates to Stock In.
3. Selects supplier from the pre-configured list.
4. Selects the item from the catalog.
5. Enters quantity received and date; optionally records the supplier's challan number.
6. Taps Save.
7. System immediately updates the item's stock balance.
8. If a purchase order exists in the system for this item, it is auto-matched and marked received.
9. If no purchase order exists, the entry is recorded as an unlinked inward entry.
10. If the quantity received is less than expected, staff adds a note; the system flags the shortfall for the owner.
11. Owner sees the updated balance and any flags on their dashboard instantly.

**Other Workflows Described (without full step-by-step detail)**

- *Material Issue to Production:* Store staff records outward stock issued to the production floor, specifying item, quantity, and purpose.
- *Finished Goods Inward:* Store staff records completed products arriving from production into the store.
- *Finished Goods Dispatch:* Store staff records products leaving as customer deliveries.
- *Material Requisition:* Supervisor raises a request specifying item and quantity; store staff receives an in-app notification and fulfills it; supervisor receives confirmation.
- *Stock Adjustment:* Store staff flags a discrepancy with correct quantity and reason; owner reviews and approves before the correction is applied to the balance.

**Approval Points**

- Stock adjustments require owner approval before taking effect.
- Deletion of any submitted entry requires owner action; all deletions are logged.
- Standard operational entries (inward, outward, finished goods, dispatch) require no approval and apply immediately.
- Material requisitions do not require owner approval; store staff fulfill them directly.

**Automation Triggers**

- Any item falling below its reorder level triggers an immediate in-app notification and email alert to the owner.
- A supervisor raising a requisition triggers an immediate in-app notification to store staff.
- Store staff fulfilling a requisition triggers a confirmation notification to the supervisor.
- A daily morning summary is sent to the owner covering items below reorder level, yesterday's movements, and unfulfilled requisitions.
- A new user being invited triggers an automated setup email with a password-creation link.

---

## 4. FEATURES

**Must-Have (MVP) — Explicitly Stated**

- Item catalog: name, item code, category (raw material / finished good / consumable), unit of measurement, current stock balance, reorder level.
- Supplier master: name, contact person, phone, address.
- Stock inward entry (raw materials from suppliers).
- Stock outward entry (material issued to production floor).
- Finished goods inward entry (completed products from production to store).
- Finished goods dispatch entry (products shipped to customers).
- Real-time current stock view for all items.
- Low stock alerts — in-app and email, triggered the moment balance falls below reorder level.
- Material requisition flow between supervisor and store staff.
- Role-based access control with three roles (Owner, Store Staff, Supervisor).
- Business setup with company name and logo.
- Owner dashboard: total items, items below reorder level, recent movements, pending requisitions.
- Session persistence with 4-digit PIN for repeat logins on trusted devices.
- In-app password management (owner/supervisor resets staff passwords directly; no OTP or external service dependency).
- Stock adjustment flag-and-approve workflow.
- Deletion logging.
- Daily morning summary notification to owner.
- New user onboarding email with password setup link.

**Phase 2 — Explicitly Stated as Future**

- Purchase order creation with inward stock matching.
- Bill of Materials defining expected material consumption per unit of finished product, with variance flagging.
- Production batch tracking linking material consumption and finished goods output to a specific production run.
- Basic reporting: monthly stock movement, material consumption, supplier-wise inward history, dispatch history, exportable to Excel.
- Expiry date tracking for perishable materials or time-limited finished goods.
- Multi-location support for businesses with more than one store or warehouse.
- Bulk import via Excel for item catalog and supplier list.
- Customer master linking dispatch entries to named customers.

**Implied Features (Required for Stated Workflows but Not Explicitly Listed)**

- Transaction history log per item (implied by month-end reconciliation avoidance and accountability requirement).
- User activity log viewable by owner (implied by the explicit statement that store staff cannot see other users' activity logs, meaning owner can).
- Notification inbox / alert history log for past alerts (explicitly mentioned as data to store, implying a UI to view it).
- Onboarding walkthrough or guided setup for first-time MSME owner (strongly implied by the statement that first-session setup is "make-or-break").
- Offline or connection-resilient entry saving for mobile users in low-connectivity environments (stated as a requirement in constraints; implies client-side queuing or retry logic).
- Confirmation screen before saving any stock entry (explicitly required to catch accidental entries before they affect balances).

---

## 5. DATA & INTEGRATIONS

**Data to Be Stored**

- Business profile: company name, address, GSTIN (if applicable), logo.
- User accounts: name, contact, role, login credentials.
- Item master: name, code, category, unit of measurement, current balance, reorder level.
- Supplier master: name, contact person, phone, address.
- Stock inward transactions: date, item, quantity, supplier, recording user.
- Stock outward transactions: date, item, quantity, purpose (production issue or wastage), recording user.
- Finished goods inward transactions: date, item, quantity, user.
- Finished goods dispatch transactions: date, item, quantity, customer name if available, user.
- Material requisitions: who raised it, item, quantity, fulfilment status.
- Notification and alert log: alert type, timestamp, trigger event.
- Full audit trail: timestamp and user identity on every transaction.

**External Integrations**

No external integrations are required for MVP. The document explicitly states that password resets must be handled within the app without OTP or external service dependency. Email is the only external channel mentioned — for low-stock alerts and new user onboarding — but no specific email service provider is named.

WhatsApp is referenced only as the painful current-state tool being replaced, not as an integration to build.

**Reporting Requirements (Phase 2)**

Monthly stock movement report, material consumption report, supplier-wise inward history, and dispatch history — all exportable to Excel. No reporting is required for MVP beyond the owner dashboard and real-time stock view.

---

## 6. TECHNICAL CONSTRAINTS

**Device Preferences**

The application must be mobile-first. Store staff and supervisors are on their feet and will use the app on mobile phones (5–6 inch screens). The owner primarily uses a desktop or laptop for configuration and reporting. A mobile-optimised browser experience is explicitly stated as sufficient for day one — no native app is required. Every screen must have large tap targets, minimal typing, dropdown selections over free-text input, and fast load times.

**Expected User Load**

Not specified numerically. Implied scale is small: one business account with three active users (owner, one store staff, one supervisor) as the base unit. The product is multi-tenant SaaS, so many such businesses will share the platform, but per-account concurrency is very low.

**Budget Range**

Pricing for end customers (not development budget) is described: a flat monthly subscription in the range of a few hundred to low thousands of rupees, with a 14–30 day free trial requiring no credit card. No development or infrastructure budget is mentioned.

**Timeline Expectations**

Not stated. There is no mention of a launch date, sprint plan, or delivery deadline anywhere in the document.

**Connectivity**

The app must function reliably on slow and inconsistent internet connections, as many target customers are in Tier 2 and Tier 3 cities. Stock entries made on mobile must save reliably even if the connection momentarily drops.

---

## 7. AUTOMATIONS & NOTIFICATIONS

**What Happens Automatically**

- Stock balance updates in real time the moment any transaction is saved — no batch processing or end-of-day sync.
- If an inward stock entry matches an open purchase order, the PO is automatically marked as received (Phase 2 feature, but the matching logic is described in the MVP workflow).
- Low stock alerts fire immediately when any item's balance drops below its reorder level — not at end of day.

**Who Gets Notified About What**

- Owner: Low stock alert (in-app + email) when any item falls below reorder level; daily morning summary (items below reorder, yesterday's movements, unfulfilled requisitions).
- Store Staff: In-app notification when a supervisor raises a material requisition.
- Supervisor: In-app confirmation when their requisition is fulfilled by store staff.
- New Users: Automated setup email with password creation link upon account invitation.

**Approval Workflows**

- Stock adjustments: Store staff flags → Owner reviews → Owner approves → Balance corrected.
- Entry deletion: Only owner can delete; action is logged automatically.
- All other daily entries: No approval, immediate effect.

---

## 8. GAPS & ASSUMPTIONS

**Unclear or Ambiguous**

- *Purchase order matching in MVP:* The stock inward workflow explicitly describes a PO-matching step ("if a pending purchase order exists, it is automatically matched"), yet purchase order creation is listed as a Phase 2 feature. It is unclear whether PO matching is expected at MVP or whether the inward entry should simply record without matching until Phase 2.
- *"Wastage" as an outward purpose:* The data model lists "wastage" as a purpose for stock outward entries, but there is no workflow, approval, or reporting described for wastage. It is unclear whether this is a meaningful tracked event or simply a label.
- *Supervisor's User Management access:* The document states the owner can grant supervisors the ability to add/remove staff and reset passwords but cannot modify other supervisors or the owner account. The boundary is stated but the mechanism for granting/revoking this is not described.
- *Customer master in MVP vs. Phase 2:* Dispatch entries can record "customer name if available" in the MVP data model, yet a formal Customer Master is listed as a Phase 2 feature. It is unclear whether MVP dispatch records a free-text customer name field or whether it is truly optional with no structured customer data.
- *"Confirmation screen before saving":* This UX requirement is stated but the exact trigger is not defined — does it apply to all entries, or only to entries above a certain quantity threshold?

**Mentioned but Not Detailed**

- *Onboarding walkthrough:* The document strongly emphasises that first-session guided setup is critical for retention, but no specific steps, screens, or content for this onboarding flow are described.
- *Offline/connection-resilient saving:* The requirement is stated clearly but no technical approach (service worker, local queue, optimistic UI) is specified.
- *Email alert system:* Email is mentioned for low-stock alerts and user invitations but no provider, sending infrastructure, or fallback is discussed.
- *PIN-based session:* A 4-digit PIN for re-entry on trusted devices is specified, but the PIN setup flow, PIN reset mechanism, and what constitutes a "trusted device" are not described.
- *GSTIN field:* Listed in the business profile data but no GST-related workflow, invoice generation, or compliance feature is described anywhere in the document. It may be stored for display purposes only, but this is not confirmed.

**Critical but Missing**

- *Development timeline and budget:* No information provided. This affects MVP scoping decisions significantly.
- *Expected number of tenant businesses at launch:* Relevant for infrastructure decisions, particularly around data isolation (which is flagged as a hard trust requirement).
- *Data backup and recovery policy:* The document emphasises that data must never be shared between businesses and that historical corrections must not corrupt records — but no backup frequency, retention period, or recovery process is described.
- *What happens when the owner account is lost or deleted:* With the owner being the sole approver and administrator, there is no described fallback if the owner loses access.
- *Multi-language support:* The target users are in Tier 2 and Tier 3 Indian cities, where English literacy may be limited among store staff and supervisors. Language is not mentioned at all.
- *Audit log accessibility:* The document states all transactions are timestamped with user identity "for accountability," but it is not described whether staff can view their own history, whether the owner gets a dedicated audit log screen, or whether this data is only used internally.


Gaps and Assumptions which are resolved here:
Section A: Unclear or Ambiguous — Resolved

A1. Purchase Order Matching in MVP

Decision: No PO matching in MVP. Remove the matching language entirely from the inward stock workflow.

The inward stock entry in MVP is a standalone record. The store staff selects the supplier, selects the item, enters the quantity received, enters the date, and optionally types the supplier's challan number as a reference text field. Nothing is matched, linked, or validated against any prior order because no purchase order exists in the system at this stage.

The sentence describing automatic PO matching was premature and should be deleted from the MVP specification. When purchase orders are introduced in Phase 2, the matching logic will be built at that point. Until then, every inward entry is independent.

No confusion should exist for the user either — the inward screen will simply not show any PO-related field in MVP.

A2. Wastage as an Outward Purpose

Decision: Wastage is a tracked, reportable outward entry type in MVP. It requires a mandatory reason note but no approval.

When store staff records a stock outward entry, they select a purpose from a fixed dropdown. The available purposes in MVP are: Production Issue, Dispatch to Customer, Wastage, and Other. If Wastage is selected, a short reason text field becomes mandatory before the entry can be saved — for example, "damaged during handling" or "expired material."

Wastage entries appear separately in the owner's dashboard and in the stock movement history so the owner can see how much material is being lost and why. There is no approval flow for wastage — requiring approval would slow down floor operations and staff would simply choose a different label to avoid the friction. Instead, the owner reviews wastage through the report and follows up with staff if numbers look unusual.

This makes wastage a meaningful, tracked category rather than a cosmetic label, without adding operational complexity.

A3. Supervisor's User Management Access

Supervisor User Management Access — Mechanism

The owner grants or revokes this access from the Supervisor's profile page inside User Management.

How Granting Works

When the owner opens any supervisor's profile, they see a toggle — "User Management Access" — off by default. Turning it on immediately activates that permission for the supervisor. No app restart, no confirmation email — takes effect instantly.

Revoking works the same way — owner turns the toggle off, supervisor loses access immediately, even if they are currently inside the app.

What the Supervisor Can and Cannot Do Once Granted

Action Supervisor (with access) Add new staff ✅ Remove staff ✅ Reset staff password ✅ Add/remove other supervisors ❌ Modify owner account ❌ Grant User Management access to others ❌ Revoke another supervisor's access ❌

The rule is simple — supervisors can only manage those below them in the hierarchy. Anything at supervisor level or above remains invisible and untouchable to them.

Audit Trail

Every action taken inside User Management — whether by the owner or a supervisor — should be logged with a timestamp and the actor's name. This way the owner always knows who added or removed whom, and when. Useful in MSME settings where accountability matters and disputes over access can arise.

A4. Customer Master in MVP vs Phase 2 

Decision: MVP uses a free-text customer name field on the dispatch entry. No structured customer master exists in MVP.

When store staff records a finished goods dispatch, there is one optional free-text field labelled Customer Name. Staff can type the name of the business or person the goods are going to, or leave it blank if it is a walk-in or informal sale. This text is stored with the dispatch record and appears in the dispatch history the owner can review.

There is no dropdown, no customer ID, no stored address or contact — nothing structured. This is intentional for MVP because MSMEs at this stage often deal with a small number of known buyers and do not need a formal customer database. When Phase 2 introduces the customer master, dispatch entries will be migrated to link against it where possible, and the free-text field will be replaced with a searchable dropdown.

This decision means dispatch reporting in MVP is limited — you can see who goods went to, but you cannot generate a customer-wise dispatch summary automatically. That limitation is acceptable for MVP.

A5. Confirmation Screen Before Saving

Decision: Confirmation screen appears for all stock entries regardless of quantity. It is not threshold-based.

Every stock entry — inward, outward, finished goods received, or dispatch — shows a confirmation screen after the staff member fills in the details and taps the Save button. This screen summarises: Item name, Quantity with unit, Supplier or Purpose, and Date. There are two buttons: Confirm and Go Back to Edit.

The reason for applying this universally rather than by threshold is that errors on small quantities are just as damaging to stock accuracy as errors on large quantities. A store person who accidentally selects the wrong item and records 5 kg when they meant a different material has corrupted two item balances, not just one. The confirmation step takes two seconds and prevents the most common class of error — wrong item or wrong quantity — without needing any threshold logic that would need to be configured and maintained.

The confirmation screen is not an approval request. It is immediate and does not notify anyone. It is simply a pause-and-verify moment for the person entering the data.

Section B: Mentioned but Not Detailed — Resolved
B1. Onboarding Walkthrough

Decision: Guided four-step setup wizard that the owner must complete before accessing the full application.

When an owner creates a new account and logs in for the first time, they are shown a setup wizard — not the dashboard. The wizard has four steps and cannot be skipped, though it can be paused and resumed.

Step one is Business Profile — the owner enters their company name and optionally uploads a logo. GSTIN is an optional field here. This takes under one minute.

Step two is Add Your Items — the owner adds at least one item to the catalog. The screen prompts them with simple language: "What materials or products does your factory deal with? Add them here." Each item requires a name, a unit of measurement selected from a dropdown (kg, litre, metre, piece, box, number, or a custom unit they can type), a category selected from raw material, finished good, or consumable, and a reorder level quantity. There is a pre-populated example item they can edit to understand the format. They can add as many items as they want, or just one to proceed.

Step three is Add Your Suppliers — the owner adds at least one supplier. Name and phone number are required. Address is optional.

Step four is Invite Your Team — the owner can invite store staff and supervisors by entering their email or phone number and selecting their role. This step can be skipped since the owner may want to test the system alone first.

After completing these steps, the owner lands on the dashboard with a short congratulations message and a prompt to record their first stock entry — with a highlighted button linking directly to the Stock In screen.

The entire wizard is designed to be completable in under fifteen minutes with no prior software experience.

B2. Offline and Connection-Resilient Saving

Decision: Optimistic UI with a local queue. Entries are saved locally first and synced to the server in the background.

When a store staff member records a stock entry on their phone and taps Confirm, the entry is written immediately to a local queue in the browser's storage on their device. The app shows a success confirmation instantly — the user sees their entry accepted and can move on. In the background, the app attempts to sync the queued entry to the server.

If the sync succeeds within a few seconds, the entry is confirmed and the queue is cleared. If the internet connection is unavailable, the entry stays in the local queue and the app shows a small, non-intrusive indicator — for example a small icon or a banner saying "2 entries pending sync." As soon as connectivity is restored, the app automatically syncs all queued entries to the server without any action required from the user.

Entries in the queue are visible to the user who created them but are not visible to other users or on the owner's dashboard until they have been successfully synced. This prevents the owner from seeing partially synced data.

The local queue is limited to the last 50 unsynced entries to prevent storage overflow on low-end phones. If the queue exceeds this limit, the app prompts the user to connect to the internet before adding more entries.

This approach — a service worker managing a local entry queue with background sync — is the correct technical implementation. It requires no special infrastructure beyond the standard web application and works within a standard browser on any Android or iOS phone.

B3. Email Alert System

Decision: Transactional email via a managed email delivery service. WhatsApp fallback considered for Phase 2.

All system emails — user invitations, low-stock alerts, and daily summary notifications — are sent through a managed transactional email delivery service. These services handle delivery reliability, bounce handling, and spam compliance without requiring any custom email server infrastructure. The application backend calls the service API and the email is delivered.

Every email is sent from a consistent sender name and address that carries the SaaS platform's brand, not the individual tenant business's name. Emails are in English for MVP, with Indian English phrasing.

There are three categories of email in MVP:

User invitation emails contain a setup link that expires after 48 hours. If the link expires, the owner can resend the invitation from within the app.

Low-stock alert emails are sent immediately when a stock balance drops below the reorder level. They contain the item name, current balance, reorder level, and a direct link to the stock view in the app. They are sent only to the owner's registered email address.

Daily summary emails are sent to the owner each morning at 8 AM in their local time. They contain a summary of items below reorder level, yesterday's total stock movements by count, and any outstanding unsynced entries if any exist. If there is nothing noteworthy — no low stock items and no pending items — the daily email is suppressed to avoid becoming noise that the owner starts ignoring.

WhatsApp notifications are a Phase 2 addition. Many MSME owners respond faster to WhatsApp than email. This will be implemented in Phase 2 once the core email infrastructure is stable.

B4. PIN-Based Session on Trusted Devices

Decision: PIN is set up during first login on a device. Trusted device status is per browser, not per hardware.

When a user logs in with email and password for the first time on a device, after successful login the app asks: "Would you like to set up a quick PIN for faster access on this device?" If they choose yes, they enter a 4-digit PIN and confirm it. This PIN is then stored securely in the browser's local storage, linked to their account session on that specific device and browser combination.

On subsequent visits to the app on the same device and browser, the user is presented with the PIN entry screen rather than the full email and password form. Entering the correct PIN unlocks the session. The full email and password is not required again unless the user logs out explicitly, clears their browser data, or the session has been inactive for more than 30 days.

A trusted device is simply a device and browser combination where the user has previously completed full login and set up a PIN. There is no device registration, no hardware fingerprinting, and no list of trusted devices visible to the owner. If a staff member's phone is lost, the owner deactivates that user's account from the app settings, which invalidates all active sessions including any PIN-cached ones.

PIN reset is available on the PIN entry screen itself via a link that says "Forgot PIN." This sends a reset link to the user's registered email. After clicking the link, the user logs in with their full email and password and is prompted to set a new PIN. There is no SMS or phone-based PIN reset in MVP — email only.

PIN is a convenience feature, not a security boundary. The security boundary is the email and password. The PIN simply reduces friction for staff who open the app many times a day.

B5. GSTIN Field

Decision: GSTIN is stored for display purposes only in MVP. No GST calculation, invoice generation, or compliance feature exists in MVP.

The GSTIN field in the business profile is a text input that stores the owner's GST Identification Number. It appears on the business profile page. It does not drive any calculation, workflow, or document in MVP. No GST rates are attached to items, no tax amounts are computed, and no GST-compliant invoice is generated.

The reason this field exists in MVP is simply that owners expect to see it in a business application and its absence would feel like an oversight. It also ensures the data is captured early so Phase 2 can build GST-aware features — such as GST-inclusive purchase records and basic e-way bill information on dispatch entries — without needing to ask owners for this information again.

Any developer reading this document should treat GSTIN as a plain text field with basic format validation (15-character alphanumeric pattern) and nothing else in MVP.

Section C: Critical but Missing — Resolved
C1. Development Timeline and Budget

Decision: This document defines MVP scope, not timeline. Timeline is determined by the development team based on this scope. However, MVP feature boundaries are fixed and non-negotiable for the purposes of this specification.

The features listed under Must-Have in this document constitute the complete MVP. No feature outside this list should be built before the MVP is live and in the hands of real users. This boundary protects development from scope creep.

For infrastructure and hosting cost planning, the MVP should be buildable and operable on minimal cloud infrastructure — a single managed database, a single application server instance, and a managed email delivery service. Costs should be low enough that the SaaS pricing can cover infrastructure from a small number of paying customers.

C2. Expected Number of Tenant Businesses at Launch

Decision: Design for up to 500 tenants at launch. No infrastructure auto-scaling required for MVP, but the data isolation architecture must be correct from day one.

The data isolation strategy for MVP is row-level isolation using a tenant ID column on every data table. Every query in the application is filtered by the authenticated user's tenant ID. This is enforced at the database query layer, not just the application layer, meaning a bug in the application logic cannot accidentally return another tenant's data.

This approach scales well to the low hundreds of tenants expected at launch without the operational complexity of separate databases per tenant. If the platform grows significantly — say beyond 5,000 tenants — a migration to schema-per-tenant or database-per-tenant can be evaluated at that point. For now, row-level isolation with a correctly enforced tenant ID is sufficient, reliable, and fast to implement.

All tenant IDs are system-generated non-sequential identifiers, never sequential integers that could be guessed or enumerated.

C3. Data Backup and Recovery Policy

Decision: Automated daily backups with a 30-day retention period. Point-in-time recovery within the last 7 days.

The production database is backed up automatically every 24 hours. Backups are stored in a separate location from the primary database. Backup retention is 30 days — meaning any backup from the last 30 days can be restored if needed.

For more granular recovery needs — for example, if a large erroneous batch of entries is discovered three days after the fact — point-in-time recovery to any moment within the last 7 days is supported. This means the database can be restored to its exact state at 2 PM on a specific day, for example.

Restores in MVP are performed manually by the development or operations team on request. There is no self-service restore tool for owners. If an owner requests a data restore, they contact support, the team validates the request, and the restore is performed within a defined support window.

Transaction-level safety is also enforced in the application — every stock entry is written to the database in a single atomic transaction, meaning a failed entry never results in a partial write that corrupts stock balances. Either the entry is fully saved or it is fully rejected.

C4. What Happens When the Owner Account is Lost or Deleted

Decision: Owner account recovery via email verification. No self-deletion of owner accounts. Account deletion requires contacting support.

Password reset for the owner follows the standard flow — they click "Forgot Password" on the login screen, enter their registered email, receive a reset link valid for one hour, and set a new password. This covers the most common case of a forgotten password.

If the owner has lost access to their registered email account as well, they contact the platform's support team. Support verifies their identity by asking for the business name, GSTIN on file, and the registered phone number. After verification, support can update the email address and send a password reset to the new address. This is a manual process and is documented in the support runbook.

Owner accounts cannot be deleted from within the application by anyone, including the owner themselves. Deleting an owner account would orphan the entire business's data. If a business wants to close their account, they contact support, who deactivate the account and retain the data for 90 days before permanent deletion — giving the owner time to export any records they need.

Transferring ownership — for example, when the original owner leaves and a new person takes over — is also a support-assisted process in MVP. The outgoing owner or a verified business representative contacts support, provides verification, and support transfers the owner role to a new email address.

C5. Multi-Language Support

Decision: English only for MVP. Hindi language support is the first Phase 2 priority based on target user demographics.

The application launches in English. All interface text, labels, error messages, notifications, and emails are in English. This is the pragmatic choice for MVP — building a correctly functioning product in one language is far better than building a poorly functioning product in multiple languages simultaneously.

However, the architecture must account for future language support from the beginning. All display strings in the frontend must be defined in a single centralised language file rather than hardcoded inline throughout the codebase. This means adding Hindi — or any other language — in Phase 2 requires translating that one file, not hunting through hundreds of screens and components.

For store staff and supervisors who are not English-literate, the MVP design compensates through minimal text — the interface relies heavily on icons, colour coding, and simple numeric inputs. The critical daily workflows for floor staff should be completable by someone who recognises the shapes and colours of buttons even if they cannot read the labels fluently.

Hindi language support is confirmed as the first Phase 2 priority. Marathi, Tamil, Telugu, and Gujarati would follow based on where the user base actually concentrates after launch.

C6. Audit Log Accessibility

Decision: Owner has a dedicated Audit Log screen. Staff can view only their own entry history. The log is read-only for everyone.

The audit log records every stock entry, every stock adjustment, every approval action, every user invitation, and every login event. Each record contains: the timestamp, the user's name and role, the action performed, and the data that was changed.

The owner can access the complete audit log from a dedicated screen in the settings area. They can filter by date range, by user, and by action type. They can see everything every user has done in the system. This screen is read-only — nothing can be edited from the audit log.

Store staff and supervisors can view their own activity history — a list of all entries they personally have recorded — from their profile screen. They cannot see other users' activity. This personal history is useful for a staff member who wants to verify what they entered earlier in the day.

The audit log data is retained indefinitely and is never deleted, even if an associated stock entry is later corrected or approved for deletion. The log records what happened including the correction event itself. This creates an immutable history that cannot be manipulated by any user including the owner, which is critical for the accountability purpose the log serves.

The audit log is not shown on the main dashboard or in any default view — it is accessed deliberately by the owner when they need to investigate something. It should not feel like surveillance to the staff in their day-to-day use of the app.