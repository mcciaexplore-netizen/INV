# MSME Inventory Platform — Tech Stack & Design Brief

> **Document type:** Engineering & Design Specification  
> **Application:** Real-time inventory management SaaS for small manufacturing MSMEs  
> **Scale target:** Up to 500 tenants at launch · 3 users per tenant · Mobile-first

---

## Step 1 — Workload Analysis

### Primary value proposition

A **UI/data hybrid**: staff interact with simple forms on mobile to log stock movements; the owner reads a live dashboard. The core technical job is **reliable write → instant read** — every transaction must hit the database and reflect on the owner's screen within seconds. There is no heavy computation, no ML, no media processing. The complexity is in correctness and access control, not in algorithmic work.

### Who uses it and how

| User | Device | Session pattern | UI priority |
|---|---|---|---|
| Owner | Desktop/laptop | Several times daily, passive review | Dashboard readability, alert visibility |
| Store staff | Mobile phone (5–6 inch) | 10–20 short sessions/day, active entry | Large tap targets, fast form completion, offline tolerance |
| Supervisor | Mobile phone | 3–5 times/day, raise/confirm | Requisition flow, stock check |

All users are behind login. No SEO requirement whatsoever. No public-facing pages.

### Top 5 critical operations by frequency

| Operation | Type | Notes |
|---|---|---|
| Stock entry (inward/outward/FG/dispatch) | CRUD write | High frequency, mobile, must survive offline, atomic |
| Real-time stock balance read | CRUD read | Owner dashboard, triggered after every write |
| Low-stock alert check | Computation + coordination | Fires after every balance-modifying write |
| Material requisition create/fulfil | CRUD + coordination | Triggers in-app notification |
| Audit log append | CRUD write | Silent, every action, immutable |

### Data characteristics

- **Strongly relational**: users → tenants, transactions → items → suppliers. Clear foreign keys everywhere. JOINs are common (e.g., item + recent transactions + current balance).
- **ACID required**: stock balance correctness is the entire product. A partial write that leaves a corrupted balance is a product-ending bug.
- **Write-heavy on floor, read-heavy for owner**: asymmetric load but both volumes are low at this scale.
- **Real-time reads expected**: owner dashboard must update within seconds of a staff entry syncing.
- **No file storage in MVP**: logo upload is the only file — small, infrequent.

### Scale requirements

- **Total users at launch:** ~500 tenants × 3 users = 1,500 registered users
- **Concurrent users (peak):** ~50–100 (factory shift hours, IST)
- **Requests/day estimate:** 500 tenants × ~30 stock movements/day × 3 API calls each = ~45,000 req/day (~2 req/min average, ~20 req/min peak)
- **Database size (Year 1):** ~500 tenants × ~10,000 transactions/year × 500 bytes/row = ~2.5 GB
- **Geography:** Single region (India, `ap-south-1` / Mumbai)

---

## Step 2 — Technology Evaluation

### A. Language & Runtime

**Based on primary operations** (relational CRUD + role-based access + transactional writes + email triggers), the recommended language is **Python** because:

1. **Django's ORM and admin are purpose-built for this workload.** Multi-tenant row-level filtering, complex JOIN queries for stock balance aggregation, and the approval workflow all map naturally to Django models and QuerySets — with far less boilerplate than FastAPI or Express would require.
2. **Django's auth framework handles the entire session/PIN/role system out of the box.** Custom user model, group-based permissions, and session management are all built in — no third-party auth library needed.
3. **Ecosystem fit:** Django REST Framework (DRF) for the API, Celery for async email tasks, django-tenants or row-level filtering by `tenant_id` — all mature, documented, and well-supported on every free-tier host.

**Alternative considered:** Node.js/Express — not chosen because the relational data model and approval workflows benefit from Django's ORM and admin interface. Node.js wins on real-time performance, but at this scale (20 req/min peak) that advantage is irrelevant. The CRUD-heavy workload is a better fit for Django's batteries-included approach.

---

### B. Frontend

**SEO requirement:** None. Application is entirely behind authentication.

**UI complexity:** Moderate. The owner dashboard needs live updates and colour-coded status indicators. Staff screens are simple sequential forms. No drag-and-drop, no collaborative editing, no complex visualisations.

**Frontend choice: React (Vite) — SPA, served as static files**

**Why:**
- Owner dashboard requires reactive state (live balance updates, notification badges, colour-coded stock indicators). Server-rendered templates would require full-page refreshes or manual AJAX for this — React handles it naturally.
- Staff mobile forms benefit from client-side validation with instant feedback before the API call, reducing errors on the confirmation screen.
- Separating frontend (static files) from backend (API) allows the frontend to be deployed on Cloudflare Pages (unlimited bandwidth, global CDN, free), keeping backend hosting costs independent.
- The offline entry queue (local storage + background sync) is a client-side concern — React with a service worker is the natural implementation.

**Rendering strategy:** Client-side rendering (CSR). No SSR needed — no public pages, no SEO. Static bundle served from CDN.

**UI library:** Tailwind CSS. Utility-first, no runtime overhead, easy to enforce the large-tap-target / high-contrast design requirements for mobile staff use.

**State management:** TanStack Query (React Query) for server state (stock balances, transaction lists, dashboard data). Zustand for local UI state (offline queue, notification count). No Redux — overkill for this workload.

**Alternative considered:** Next.js — not chosen because SSR adds complexity and cost with no benefit (no SEO requirement). A plain Vite + React SPA hosted on Cloudflare Pages is simpler, cheaper, and equally capable for this use case.

**Alternative considered:** Django templates + HTMX — considered seriously because the backend is Django anyway. Rejected because: (a) the offline entry queue requires client-side JavaScript regardless, (b) the owner's live dashboard is a meaningfully interactive component that HTMX would make awkward, and (c) separating the SPA enables independent deployment of frontend vs backend.

---

### C. Backend

**Framework: Django 4.x + Django REST Framework**

**Why:**
- The product is essentially a multi-tenant CRUD API with role-based permissions, approval workflows, and email triggers. This is Django's native territory.
- Django's permission system maps directly to the three-role RBAC matrix. Custom model-level permissions (e.g., "can_see_valuation") are first-class citizens.
- Django signals handle the "fire low-stock alert after every balance update" requirement cleanly — a `post_save` signal on `StockTransaction` triggers the check without polluting the view logic.
- Django admin gives the ops/support team a free internal tool for handling account recovery, tenant management, and support requests — all described in the spec as support-assisted processes.

**Architecture: Monolith.** At 500 tenants and 20 req/min peak, microservices would be over-engineering. A single Django application handles the API, background tasks (via Celery), and admin interface. This is the correct choice for an MSME-scale SaaS product.

**Language:** Python 3.11+

**Hosting:** Render (free tier: 750 hours/month, includes managed PostgreSQL, auto-deploy from Git)

**Alternative considered:** FastAPI — not chosen because FastAPI requires more manual assembly (no built-in auth, admin, permissions, signals). The productivity loss is not justified when the workload is standard CRUD, not high-performance async computation.

---

### D. Database

**Choice: PostgreSQL via Supabase (free tier: 500 MB, up to 50,000 rows per table)**

**Why:**

- **ACID is non-negotiable.** Stock balance correctness requires atomic transactions — a partial write must fully roll back. PostgreSQL's transaction model is the industry standard for this. Document databases (MongoDB, Firestore) would require application-level transaction management, which is fragile.
- **Row-level security (RLS):** Supabase's built-in RLS enforces tenant isolation at the database layer, which the spec explicitly requires ("enforced at DB query layer, not just application layer").
- **Real-time subscriptions:** Supabase's Realtime feature broadcasts Postgres `NOTIFY` events over WebSocket. The owner's dashboard can subscribe to changes on the `stock_transactions` table for their `tenant_id` and update in real time without polling — solving the live balance update requirement elegantly.
- **Free tier sufficiency:** Year 1 estimate is ~2.5 GB, which exceeds Supabase's 500 MB free tier. However, the Supabase free tier is sufficient for the trial period and early months. At scale, Supabase Pro ($25/month) with 8 GB storage is the natural upgrade — still well within the product's pricing model.

**Tenant isolation implementation:** `tenant_id` UUID column on all data tables. Django middleware injects the authenticated user's `tenant_id` into every QuerySet. Supabase RLS policies provide a second enforcement layer.

**Alternative considered:** Neon (3 GB free tier) — seriously considered for the larger free storage. Rejected because Neon does not offer built-in real-time subscriptions, and the Supabase Realtime feature solves the live dashboard requirement without needing a separate WebSocket infrastructure.

**Alternative considered:** Firebase Firestore — rejected because the data model is strongly relational (ACID required), and Firestore's document model would force denormalisation that creates consistency risks for stock balance calculations.

---

### E. Authentication

**Choice: Django's built-in authentication + custom JWT for the React SPA**

**Why:**
- The spec explicitly prohibits OTP or external service dependency for password resets. All recovery flows are in-app or email-link based. This rules out Firebase Auth and Supabase Auth (which default to OTP/magic-link flows).
- The PIN session system (4-digit PIN stored in browser local storage, full re-auth after 30 days) is custom logic that is easier to implement as part of the Django session/JWT system than to bolt onto a BaaS auth provider.
- Django's `AbstractBaseUser` supports the custom user model (role field, `um_access_granted` boolean, `is_active` flag) without any workaround.

**Implementation:**
- `djangorestframework-simplejwt` for API token issuance. Access token (short-lived: 15 min) + refresh token (30 days, stored in HttpOnly cookie).
- PIN is a client-side convenience layer stored in browser local storage. On PIN entry, the frontend checks the locally stored PIN and uses the existing refresh token to silently re-issue an access token. The PIN itself is never sent to the server.
- Password reset: Django's `PasswordResetView` sends an email with a time-limited HMAC token link. No OTP, no SMS.

**Login methods:** Email + password (primary). Mobile number as username alternative (stored, used for lookup). 4-digit PIN for trusted-device re-entry (client-side only).

**Alternative considered:** Supabase Auth — rejected because it defaults to magic-link and OTP flows, requires external service dependency for password reset, and does not support the custom in-app recovery flow the spec requires.

---

### F. File Storage

**Scope in MVP:** Logo upload only (business profile). Small files (~100–500 KB), infrequent (once per tenant at setup), display only.

**Choice: Supabase Storage (1 GB free, already in stack)**

**Why:** No additional service needed. Supabase Storage integrates directly with the Supabase project and Postgres RLS policies. A single bucket `logos` with RLS policy "owner can upload/update their own tenant's logo" handles the entire requirement. Cloudinary would be over-engineering for a single small image per tenant.

**Free tier:** 1 GB storage. At ~500 KB average logo size × 500 tenants = 250 MB. Well within limits.

---

### G. Hosting Strategy

**Frontend: Cloudflare Pages (free tier: unlimited bandwidth, unlimited requests)**

- React SPA is a static build artifact — no server needed.
- Cloudflare Pages serves the bundle from edge nodes globally, ensuring fast load times even on mobile in Tier 2/3 Indian cities.
- Zero cold-start (static files, not functions).
- Free custom domain + SSL included.

**Backend: Render (free tier: 750 hours/month)**

- Django application deployed as a web service on Render.
- Auto-deploy from Git on push to `main`.
- **Cold start caveat:** Render's free tier spins down after 15 minutes of inactivity (~30s cold start). Mitigation: a lightweight cron ping every 14 minutes (via Render's Cron Job, also free tier) keeps the instance warm during business hours (6 AM – 10 PM IST).
- Render's free PostgreSQL is limited (90 days). **Use Supabase PostgreSQL instead** — connect Render's Django app to the Supabase Postgres connection string.

**Background tasks (email, alert checks): Celery + Redis via Upstash (free tier: 10,000 commands/day, 256 MB)**

- Celery workers handle low-stock alert emails and daily summary emails asynchronously so they never block the API response.
- Upstash Redis is the Celery broker — free tier supports the expected task volume (~5,000 alert checks/day at 500 tenants).
- Celery Beat (scheduled tasks) handles the 8 AM daily summary email dispatch.

**Hosting summary:**

| Component | Service | Free tier limit |
|---|---|---|
| Frontend (React SPA) | Cloudflare Pages | Unlimited bandwidth |
| Backend (Django API) | Render | 750 hrs/month |
| Database (PostgreSQL) | Supabase | 500 MB storage, 2 projects |
| File Storage (logos) | Supabase Storage | 1 GB |
| Task queue (Celery broker) | Upstash Redis | 10,000 cmds/day |
| Real-time (dashboard) | Supabase Realtime | 200 concurrent connections |

---

### H. Integrations

**Email — Resend**

- 3,000 emails/month free (100/day). Sufficient for MVP: ~500 low-stock alerts/day + ~500 daily summaries + occasional invitations = well within 3,000/month at early scale.
- Python SDK (`resend` package) integrates directly with Django/Celery.
- Setup: immediate, no KYC or approval required.
- Sender domain verification required (~10 minutes).

**WhatsApp — Deferred to Phase 2**

- Meta Business Cloud API offers 1,000 free conversations/month but requires Facebook Business Manager verification (3–7 days KYC). Not needed for MVP.

| Integration | Provider | SDK | Free tier | Setup time |
|---|---|---|---|---|
| Transactional email | Resend | Python + JS | 3,000/month | Immediate |
| WhatsApp notifications | Meta Business Cloud API | REST | 1,000 conversations/month | 3–7 days (Phase 2) |

---

## Step 3 — Full Stack Recommendation

### Technology Stack

**Frontend**
- Framework: React 18 (Vite)
- UI Library: Tailwind CSS
- State: TanStack Query (server state) + Zustand (local state)
- Offline: Service Worker + background sync (Workbox)
- Hosting: Cloudflare Pages (free, unlimited bandwidth)

**Backend**
- Framework: Django 4.x + Django REST Framework
- Language: Python 3.11+
- Auth: django-restframework-simplejwt (JWT)
- Tasks: Celery + Upstash Redis
- Hosting: Render (free tier, 750 hrs/month)

**Database**
- Type: PostgreSQL
- Provider: Supabase (500 MB free, RLS, Realtime)
- ORM: Django ORM

**Authentication**
- Method: Django custom user model + simplejwt
- Login: Email/password (primary), mobile number as alias
- Session: JWT access token (15 min) + refresh (30 days, HttpOnly cookie) + client-side PIN (convenience layer)

**File Storage**
- Provider: Supabase Storage (logos only, 1 GB free)

**Real-time**
- Provider: Supabase Realtime (WebSocket subscription on `stock_transactions` table, filtered by `tenant_id`)

**Email**
- Provider: Resend (3,000/month free, Python SDK)

---

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      USER DEVICES                           │
│  Owner (Desktop)          Store Staff / Supervisor (Mobile) │
│  React SPA                React SPA (offline-capable)       │
└──────────────┬────────────────────────┬─────────────────────┘
               │                        │
               ▼                        ▼
┌─────────────────────────────────────────────────────────────┐
│              CLOUDFLARE PAGES (Static CDN)                  │
│  React 18 + Vite build · Tailwind CSS · TanStack Query      │
│  Service Worker → local queue (up to 50 entries offline)    │
└──────────────┬────────────────────────┬─────────────────────┘
               │ HTTPS REST API         │ WebSocket (Realtime)
               ▼                        ▼
┌──────────────────────┐   ┌─────────────────────────────────┐
│   RENDER (Backend)   │   │        SUPABASE REALTIME        │
│  Django 4 + DRF      │   │  Postgres NOTIFY → WebSocket    │
│  simplejwt auth      │   │  Owner dashboard live updates   │
│  Row-level tenant    │   └─────────────────────────────────┘
│  filtering           │
│  Django signals      │──────────────────────────┐
│  (post_save →        │                          │
│   alert check)       │                          ▼
└──────────┬───────────┘              ┌───────────────────────┐
           │                          │  UPSTASH REDIS        │
           │ Django ORM               │  Celery task broker   │
           ▼                          └──────────┬────────────┘
┌──────────────────────┐                         │ async tasks
│   SUPABASE POSTGRES  │              ┌───────────▼────────────┐
│  PostgreSQL 15       │              │  CELERY WORKERS        │
│  Row-level security  │◄─────────────│  Low-stock emails      │
│  Supabase Storage    │              │  Daily summary (8 AM)  │
│  (logos bucket)      │              │  Invitation emails     │
└──────────────────────┘              └──────────┬─────────────┘
                                                 │
                                                 ▼
                                      ┌──────────────────────┐
                                      │  RESEND              │
                                      │  Transactional email │
                                      │  3,000/month free    │
                                      └──────────────────────┘
```

---

### Free Tier Capacity Analysis

**Expected users:** 1,500 registered · 50–100 concurrent peak

**Expected daily requests:**
- Stock entries: 500 tenants × 15 avg entries/day × 2 API calls = 15,000
- Dashboard reads: 500 owners × 10 checks/day = 5,000
- Requisitions: 500 tenants × 3/day × 2 calls = 3,000
- Auth/misc: ~5,000
- **Total: ~28,000 req/day (~1 req/sec average, ~5 req/sec peak)**

**Database size estimate (Year 1):**
- StockTransaction: 500 tenants × 5,000 entries/year × 300 bytes = 750 MB
- AuditLog: 500 tenants × 8,000 events/year × 250 bytes = 1 GB
- All other tables: ~100 MB
- **Total: ~1.85 GB**

| Component | Usage estimate | Free limit | Status |
|---|---|---|---|
| Cloudflare Pages (frontend) | ~10 GB/month bandwidth | Unlimited | ✅ No issue ever |
| Render (backend) | 720 hrs/month (always-on with cron ping) | 750 hrs/month | ✅ Fits (30 hr buffer) |
| Supabase Postgres (storage) | ~1.85 GB at Year 1 end | 500 MB | ⚠️ Upgrade needed at ~Month 4 |
| Supabase Realtime (connections) | ~50 concurrent owner sessions | 200 connections | ✅ Comfortable |
| Supabase Storage (logos) | ~250 MB (500 tenants × 500 KB) | 1 GB | ✅ Fits |
| Upstash Redis (tasks) | ~3,000 Celery commands/day | 10,000/day | ✅ Fits |
| Resend (email) | ~1,500 emails/day at full scale | 100/day free | ⚠️ See note below |

**Resend note:** The 100 emails/day free tier covers early development and the first ~20 active tenants. As tenants grow, Resend's paid tier at $20/month (50,000 emails/month) is the first necessary paid upgrade. At 500 tenants, expected email volume is ~1,000/day — still within the $20/month tier.

**Upgrade triggers:**

- Supabase: upgrade to Pro ($25/month) at ~Month 4 when database approaches 500 MB. Provides 8 GB storage.
- Resend: upgrade to $20/month plan at ~50 active tenants (generating >100 emails/day).
- Render: upgrade to Starter ($7/month) if cold start becomes unacceptable for the owner experience. Cron ping mitigation should defer this indefinitely.

---

### Tradeoffs & Alternatives

**1. Supabase BaaS vs self-managed Postgres on Render**
Supabase was chosen for its integrated Realtime feature (live dashboard updates), built-in RLS (enforces tenant isolation at DB layer), and Storage (logos). The tradeoff is that Supabase's free tier has a 500 MB storage limit, requiring an earlier paid upgrade than Neon (3 GB free). Given that Supabase's Realtime alone would otherwise require a separate WebSocket infrastructure (e.g., Pusher, which has 200k messages/day free but adds service complexity), the tradeoff is worth it.

**2. Django monolith vs microservices**
Microservices were not considered seriously. At 500 tenants and 5 req/sec peak, a distributed architecture would add operational overhead (multiple deployments, inter-service auth, distributed tracing) with no performance benefit. A monolith is the correct choice until the product has validated market fit and scale demands it.

**3. React SPA vs Django templates + HTMX**
HTMX was genuinely considered given the backend is Django. Rejected for two reasons: (a) the offline entry queue for mobile staff requires a service worker regardless, which already pulls JavaScript into the build; (b) the owner's live dashboard requires WebSocket subscription to Supabase Realtime — this is JavaScript that cannot be avoided. Given JavaScript is required anyway, a full React SPA is cleaner than a hybrid HTMX + custom WebSocket JS approach.

**4. Firebase (full BaaS) vs current stack**
Firebase would simplify auth, real-time, and storage into a single platform. Rejected because: (a) Firestore's document model is a poor fit for the relational inventory data (ACID transactions across multiple collections are cumbersome); (b) Firebase Auth defaults to OTP/magic-link which the spec prohibits; (c) Firestore pricing is per-read/write which becomes unpredictable at the write-heavy inventory-logging workload.

**5. Next.js vs Vite + React SPA**
Next.js adds SSR/ISR capability. With zero SEO requirement and all pages behind authentication, SSR provides no benefit and adds deployment complexity (requires a Node.js server, not a static CDN). Vite produces a faster build and a simpler deployment to Cloudflare Pages.

---

## Design Brief

```
DESIGN_BRIEF_START

THEME: warm-industrial

PERSONALITY: grounded precise

FONTS:
  Heading: DM Sans 600 (compact, technical without being cold)
  Body:    IBM Plex Sans 400 (engineered legibility, strong at small sizes on mobile)
  Accent:  IBM Plex Mono 500 (for stock numbers, quantities, timestamps — makes data feel authoritative)

COLORS (CSS variables — all hex values):
  --color-bg:          #F5F2ED   ← warm off-white, like uncoated paper — reduces glare on factory floor
  --color-surface:     #FEFCF9   ← slightly brighter card surface
  --color-border:      #DDD8CF   ← warm taupe divider — not cold grey
  --color-text:        #1C1A17   ← near-black with warmth
  --color-text-muted:  #7A7269   ← warm medium grey for labels
  --color-primary:     #1A6B4A   ← deep forest green — stock health, action, brand
  --color-accent:      #C4521A   ← burnt sienna — CTAs, alerts, reorder warnings
  --color-success:     #1D8A5A   ← healthy stock level indicator
  --color-warning:     #B07012   ← approaching reorder level
  --color-danger:      #B53A2A   ← below reorder level, critical state

BACKGROUND: Subtle micro-grain noise texture (3% opacity SVG filter) over flat --color-bg;
            no gradients; factory-floor readability over decorative depth.

MOTION: Page load — staggered card reveal at 60ms intervals (opacity 0→1, y +6px→0);
        stock level badge transitions — colour change animates over 300ms ease-out;
        confirmation screen slides up from bottom on mobile (translateY 100%→0, 200ms ease-out).

LAYOUT: Comfortable density — 16px base grid, 24px card padding; owner dashboard uses
        a 2-column metric card row above a full-width transaction list; staff entry screens
        are single-column with 56px minimum tap targets; tables only for audit log and
        stock history (never for forms or dashboards).

AVOID:
  1. Startup-blue primary colours (#3B82F6 or similar) — this is a factory tool, not a fintech app
  2. White-on-dark colour schemes — staff use phones in bright, often outdoor environments
  3. Rounded pill buttons on every element — reserve heavy rounding for status badges only;
     action buttons use subtle 6px radius to feel grounded and deliberate

REFERENCE: Notion's calm information density crossed with Figma's precision colour use —
           but warmer, more material, less digital-native. Closest single reference:
           the aesthetic of Basecamp's Hey.com inbox: purposeful restraint, warm surfaces,
           type doing the heavy lifting.

DESIGN_BRIEF_END
```

---

*Document complete. Copy the `DESIGN_BRIEF_START...END` block separately for injection into UI module prompts in Stage 2.*
