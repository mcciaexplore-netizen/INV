order to execute modules is 1 → 2 → 11 → 3 → 5 → 13 → 6 → 8 → 9 → 7 → 10 → 12 → 4


MODULE 1: Database Schema & Tenant Architecture
COMPLEXITY: complex
CONTAINS: n/a
TECH: Supabase PostgreSQL, Django ORM, django migrations, Row-Level Security policies
INPUT: Entity definitions from product spec (Business, User, Item, Supplier, StockTransaction, MaterialRequisition, StockAdjustment, AuditLog)
OUTPUT: All tables created with tenant_id isolation, RLS policies enforced, indexes on tenant_id + item_id + created_at, non-sequential UUID PKs
DEPENDS ON: none
INTEGRATIONS: none
APPROVALS: no
AUTOMATIONS: no
HAS_UI: no
MANUAL SETUP: Enable Supabase Realtime on stock_transactions table; configure RLS policies in Supabase dashboard

---

MODULE 2: Authentication & Session System
COMPLEXITY: complex
CONTAINS: n/a
TECH: Django custom AbstractBaseUser, djangorestframework-simplejwt, HttpOnly cookie refresh token, client-side PIN (Zustand + localStorage)
INPUT: Email/mobile + password credentials; role assignment from owner; PIN entry on trusted device
OUTPUT: JWT access token (15 min) + refresh token (30 days HttpOnly cookie); PIN-gated re-entry flow; role-aware session context in React
DEPENDS ON: Module 1
INTEGRATIONS: none
APPROVALS: no
AUTOMATIONS: no
HAS_UI: yes
MANUAL SETUP: none

---

MODULE 3: User Management & RBAC
COMPLEXITY: complex
CONTAINS: n/a
TECH: Django custom permissions, DRF ViewSets with role-based permission classes, Resend SDK (invitation email)
INPUT: Owner action (invite/deactivate/toggle UM access); new user credentials on first login
OUTPUT: User accounts created with role + permissions; invitation email dispatched; supervisor UM access toggle; all UM actions written to AuditLog; session invalidation on deactivate
DEPENDS ON: Module 1, Module 2, Module 11
INTEGRATIONS: Resend (invitation email with 48hr HMAC token link)
APPROVALS: no
AUTOMATIONS: yes — invitation triggers setup email immediately on owner action
HAS_UI: yes
MANUAL SETUP: Verify sender domain in Resend dashboard; set RESEND_API_KEY in Render environment

---

MODULE 4: Onboarding Wizard
COMPLEXITY: complex
CONTAINS: n/a
TECH: React multi-step wizard (Zustand step state), DRF endpoints for business profile + first item + first supplier + team invite
INPUT: Owner first login (no prior wizard completion flag)
OUTPUT: Business profile saved; minimum 1 item + 1 supplier created; optional team invites triggered; wizard_completed flag set; owner lands on dashboard with first-entry CTA
DEPENDS ON: Module 1, Module 2, Module 3, Module 5, Module 6
INTEGRATIONS: Resend (team invite emails if Step 4 used)
APPROVALS: no
AUTOMATIONS: no
HAS_UI: yes
MANUAL SETUP: none

---

MODULE 5: Item Catalog & Supplier Master
COMPLEXITY: merged
CONTAINS: Item catalog CRUD (name, code, category, unit, reorder level, is_active), Supplier master CRUD (name, contact, phone, address)
TECH: Django ModelViewSet, DRF serializers, Tailwind form components
INPUT: Owner-submitted item and supplier data
OUTPUT: Item and supplier records persisted; available as dropdown options in all transaction entry screens
DEPENDS ON: Module 1, Module 2
INTEGRATIONS: none
APPROVALS: no
AUTOMATIONS: no
HAS_UI: yes
MANUAL SETUP: none

---

MODULE 6: Stock Transaction Entry (Inward / Outward / FG / Dispatch)
COMPLEXITY: complex
CONTAINS: n/a
TECH: Django atomic transactions, DRF write serializers, Workbox service worker (offline queue, max 50 entries), background sync API, React confirmation screen component
INPUT: Staff-submitted entry (type, item_id, quantity, supplier/purpose/customer, date, optional challan ref); wastage_reason mandatory when purpose=wastage
OUTPUT: StockTransaction row created atomically; item current_balance updated; AuditLog entry appended; entry visible to owner immediately on sync; offline queue cleared on successful sync
DEPENDS ON: Module 1, Module 2, Module 5
INTEGRATIONS: none
APPROVALS: no
AUTOMATIONS: yes — post_save signal triggers low-stock check (Module 9) after every balance-modifying write
HAS_UI: yes
MANUAL SETUP: none

---

MODULE 7: Material Requisition Flow
COMPLEXITY: complex
CONTAINS: n/a
TECH: Django model (MaterialRequisition), DRF endpoints, Supabase Realtime WebSocket subscription (supervisor + staff notification delivery)
INPUT: Supervisor submits requisition (item_id, quantity_requested); store staff fulfils and links to outward transaction
OUTPUT: Requisition record created (status: pending → fulfilled); in-app notification pushed to store staff on raise; in-app confirmation pushed to supervisor on fulfilment; linked StockTransaction (outward, production_issue) created; AuditLog updated
DEPENDS ON: Module 1, Module 2, Module 6, Module 12
INTEGRATIONS: none
APPROVALS: no
AUTOMATIONS: yes — requisition raise triggers real-time notification to store staff; fulfilment triggers real-time notification to supervisor
HAS_UI: yes
MANUAL SETUP: none

---

MODULE 8: Stock Adjustment (Flag & Approve)
COMPLEXITY: complex
CONTAINS: n/a
TECH: Django StockAdjustment model, DRF endpoints with owner-only approval permission, Django signal on approval to update balance atomically
INPUT: Staff flags discrepancy (item_id, physical_count, reason); owner reviews and approves or rejects
OUTPUT: StockAdjustment record persisted (status: pending → approved/rejected); on approval — item balance corrected via new corrective StockTransaction; on rejection — balance unchanged; both outcomes written to AuditLog; original transaction preserved
DEPENDS ON: Module 1, Module 2, Module 6, Module 12
INTEGRATIONS: none
APPROVALS: yes — owner must approve before balance changes
AUTOMATIONS: no
HAS_UI: yes
MANUAL SETUP: none

---

MODULE 9: Low-Stock Alert Engine
COMPLEXITY: complex
CONTAINS: n/a
TECH: Django post_save signal, Celery task (async email dispatch), Upstash Redis (broker), Resend SDK, Supabase Realtime (in-app badge push)
INPUT: Post-save signal from StockTransaction with updated item balance and reorder_level
OUTPUT: If balance < reorder_level AND reorder_level > 0: in-app notification pushed to owner via Supabase Realtime; low-stock alert email dispatched via Resend; alert entry written to AuditLog
DEPENDS ON: Module 1, Module 6, Module 12
INTEGRATIONS: Resend (low-stock alert email), Supabase Realtime (in-app push)
APPROVALS: no
AUTOMATIONS: yes — triggered by post_save signal on StockTransaction; fires immediately, not batched
HAS_UI: no
MANUAL SETUP: Configure Upstash Redis URL in Render environment variables; set Celery broker URL

---

MODULE 10: Daily Summary Email (Cron)
COMPLEXITY: complex
CONTAINS: n/a
TECH: Celery Beat (scheduled task), Resend SDK, Django ORM aggregation queries
INPUT: Scheduled trigger at 08:00 IST daily; queries per-tenant: items below reorder level, yesterday's transaction count by type, unfulfilled requisitions
OUTPUT: Per-owner summary email dispatched via Resend (suppressed if no noteworthy data); email delivery logged in AuditLog
DEPENDS ON: Module 1, Module 5, Module 6, Module 7, Module 9
INTEGRATIONS: Resend (daily summary email)
APPROVALS: no
AUTOMATIONS: yes — Celery Beat cron trigger at 08:00 IST; suppression logic runs per tenant before dispatch
HAS_UI: no
MANUAL SETUP: Set Celery Beat schedule in Django settings; configure IST timezone (Asia/Kolkata); add Render Cron Job (GET /health every 14 min to prevent cold start)

---

MODULE 11: Audit Log
COMPLEXITY: complex
CONTAINS: n/a
TECH: Django post_save / post_delete signals + explicit service calls, AuditLog model (immutable — no update/delete endpoints exposed), DRF read-only ViewSet
INPUT: Every action across all modules (stock entries, approvals, deletions, user management, login events) triggers an audit write with actor, timestamp, entity_type, entity_id, data_snapshot JSON
OUTPUT: Immutable append-only AuditLog table; owner can read full log filtered by date/user/action; staff/supervisor can read own entries only; no edit or delete endpoint exists at any permission level
DEPENDS ON: Module 1, Module 2
INTEGRATIONS: none
APPROVALS: no
AUTOMATIONS: yes — signal-driven write fires on every state-changing operation across all modules
HAS_UI: yes
MANUAL SETUP: none

---

MODULE 12: Real-Time Dashboard & Stock View
COMPLEXITY: complex
CONTAINS: n/a
TECH: Supabase Realtime (WebSocket, tenant-filtered subscription on stock_transactions), React (TanStack Query for initial load, Realtime for live updates), Tailwind colour-coded status badges (green/amber/red)
INPUT: Owner authentication context (tenant_id); live Postgres NOTIFY events from stock_transactions; aggregated balance query on mount
OUTPUT: Owner dashboard displaying: total items, items below reorder level (red), items approaching reorder (amber), healthy items (green), recent movements list, pending requisitions count, pending adjustments count; updates in real time on any staff transaction sync
DEPENDS ON: Module 1, Module 2, Module 5, Module 6, Module 7, Module 8, Module 9
INTEGRATIONS: Supabase Realtime
APPROVALS: no
AUTOMATIONS: no
HAS_UI: yes
MANUAL SETUP: Enable Supabase Realtime replication on stock_transactions and material_requisitions tables in Supabase dashboard

---

MODULE 13: Business Profile & App Shell
COMPLEXITY: merged
CONTAINS: Business profile setup/edit (company name, logo upload, GSTIN display), Shared app shell (navigation, sidebar, role-aware route guards, mobile bottom nav, error/empty states)
TECH: React Router, Zustand (auth context, role context), Supabase Storage (logo bucket), Tailwind layout components
INPUT: Owner business profile data; authenticated user role for route guard decisions
OUTPUT: Business profile persisted; logo stored in Supabase Storage logos bucket; app shell renders correct navigation per role; unauthenticated routes redirect to login
DEPENDS ON: Module 1, Module 2
INTEGRATIONS: Supabase Storage (logo upload only)
APPROVALS: no
AUTOMATIONS: no
HAS_UI: yes
MANUAL SETUP: Create logos bucket in Supabase Storage; set RLS policy (tenant owner can upload/update own logo only)