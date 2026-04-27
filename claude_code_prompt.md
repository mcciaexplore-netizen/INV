# Claude Code — Master Build Prompt
## MSME Inventory Management Platform

---

## How to read this prompt

All product context lives in the `context/` folder. Read every file in that folder before writing a single line of code. The files contain the product specification, data architecture, module plan, tech stack decisions, and design brief. This prompt tells you **how** to build. The context files tell you **what** to build.

---

## Architecture correction — read this first

The context files describe a **multi-tenant SaaS** architecture where all MSMEs share one database using a `tenant_id` column. **Disregard that model entirely.**

This application uses a **single-tenant deployment model** instead.

### What this means in plain terms

Each MSME business gets their own **completely isolated deployment**:

- Their own PostgreSQL database (no shared tables, no `tenant_id` column anywhere)
- Their own Django backend instance
- Their own environment variables and secrets
- Their own Supabase project
- The React frontend is a single shared static build, but it points to each tenant's own backend URL via environment configuration

There is no cross-tenant data risk because tenants do not share infrastructure at the database or backend layer. One MSME's data physically cannot reach another MSME's data.

### What to remove from the context spec

Every reference to the following must be ignored during implementation:

- `tenant_id` column — do not add this field to any model or table
- Row-level security policies filtering by tenant — not needed
- Multi-tenant middleware injecting `tenant_id` into QuerySets — do not build this
- Non-sequential UUID tenant IDs for enumeration protection — not applicable
- The "500 tenant" scale estimates — each deployment serves one business (owner + store staff + supervisor)

### What replaces it

Each deployment has one `Business` record in the database. This is the single owner record for that installation. There is no tenant filtering anywhere. Every query returns all records in the database because all records belong to the one business running this instance.

The `Business` model's `id` is still a UUID (good practice) but it carries no multi-tenant meaning.

---

## Project structure to create

```
msme-inventory/
├── backend/                  # Django application
│   ├── config/               # Django settings, urls, wsgi, asgi
│   │   ├── settings/
│   │   │   ├── base.py
│   │   │   ├── development.py
│   │   │   └── production.py
│   │   ├── urls.py
│   │   ├── wsgi.py
│   │   └── asgi.py
│   ├── apps/
│   │   ├── core/             # Business profile, shared utilities
│   │   ├── users/            # Custom user model, auth, RBAC
│   │   ├── inventory/        # Items, suppliers, stock transactions
│   │   ├── requisitions/     # Material requisition flow
│   │   ├── adjustments/      # Stock adjustment flag-and-approve
│   │   ├── notifications/    # Alert engine, audit log
│   │   └── dashboard/        # Aggregation views for owner dashboard
│   ├── requirements.txt
│   ├── manage.py
│   └── .env.example
├── frontend/                 # React + Vite application
│   ├── src/
│   │   ├── api/              # Axios instance, all API call functions
│   │   ├── components/       # Shared UI components
│   │   ├── pages/            # Route-level page components
│   │   ├── stores/           # Zustand stores
│   │   ├── hooks/            # Custom React hooks
│   │   └── utils/            # Helpers, formatters, offline queue
│   ├── public/
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
├── context/                  # Product spec files — READ ONLY, never modify
├── docker-compose.yml        # Local development only
└── README.md
```

---

## Module execution order

Build modules in this exact sequence. Do not start a module until all its dependencies are complete and their tests pass.

```
Module 1 → Module 2 → Module 11 → Module 3 → Module 5 →
Module 13 → Module 6 → Module 8 → Module 9 → Module 7 →
Module 10 → Module 12 → Module 4
```

---

## Module-by-module build instructions

### Module 1 — Database Schema

**What to build:**

Create all Django models with no `tenant_id` field on any of them. Every model is implicitly scoped to the single business installation.

Models to create across their respective apps:

```
core/models.py
  - Business(id UUID PK, company_name, address, gstin optional,
             logo_url optional, created_at)

users/models.py
  - User(id UUID PK, name, email unique, mobile optional,
         role enum[owner|staff|supervisor], password_hash,
         um_access_granted bool default False, is_active bool,
         created_at)

inventory/models.py
  - Item(id UUID PK, name, item_code optional, category enum[raw_material|
         finished_good|consumable], unit, reorder_level decimal,
         is_active bool default True, created_at)
  - Supplier(id UUID PK, name, contact_person optional, phone optional,
             address optional, is_active bool default True, created_at)
  - StockTransaction(id UUID PK, item FK→Item, user FK→User,
                     type enum[inward|outward|fg_inward|dispatch],
                     purpose enum[production_issue|wastage|dispatch_to_customer|other] nullable,
                     quantity decimal, supplier FK→Supplier nullable,
                     challan_ref optional, customer_name optional,
                     wastage_reason optional, transaction_date date,
                     created_at timestamp, is_deleted bool default False)

requisitions/models.py
  - MaterialRequisition(id UUID PK, item FK→Item, raised_by FK→User,
                        fulfilled_by FK→User nullable, quantity_requested decimal,
                        status enum[pending|fulfilled|cancelled],
                        raised_at timestamp, fulfilled_at timestamp nullable)

adjustments/models.py
  - StockAdjustment(id UUID PK, item FK→Item, flagged_by FK→User,
                    system_balance decimal, physical_count decimal,
                    reason text, status enum[pending|approved|rejected],
                    reviewed_by FK→User nullable, reviewed_at timestamp nullable)

notifications/models.py
  - AuditLog(id UUID PK, user FK→User nullable, action_type string,
             entity_type string, entity_id UUID, data_snapshot JSON,
             created_at timestamp)
  - NotificationLog(id UUID PK, recipient FK→User, notification_type string,
                    message text, is_read bool default False, created_at timestamp)
```

**Computed property — current stock balance:**

Do NOT store `current_balance` as a database column on `Item`. It must be computed as an annotation on every queryset that needs it:

```python
from django.db.models import Sum, Case, When, DecimalField, Value
from django.db.models.functions import Coalesce

Item.objects.annotate(
    current_balance=Coalesce(
        Sum(
            Case(
                When(stocktransaction__is_deleted=False,
                     stocktransaction__type__in=['inward', 'fg_inward'],
                     then='stocktransaction__quantity'),
                When(stocktransaction__is_deleted=False,
                     stocktransaction__type__in=['outward', 'dispatch'],
                     then=Value(0) - 'stocktransaction__quantity'),  # subtract
                default=Value(0),
                output_field=DecimalField()
            )
        ),
        Value(0),
        output_field=DecimalField()
    )
)
```

Every API endpoint that returns item data must use this annotated queryset. Never read a stored balance field.

**Validation rules to enforce at model level:**

- `quantity` on StockTransaction: must be > 0
- `reorder_level` on Item: must be >= 0
- `wastage_reason`: required if `purpose == 'wastage'` (enforce in serializer clean, not just model)
- `gstin` on Business: if provided, validate 15-character alphanumeric pattern with regex
- All UUID primary keys: use `uuid.uuid4` as default, `editable=False`

**Migrations:**

Run `makemigrations` and `migrate` after all models are defined. Ensure migrations are committed. Write a `0002_seed_initial_data.py` migration that creates one default `Business` record so the application is never in an empty state.

---

### Module 2 — Authentication & Session System

**What to build:**

Custom Django user replacing `AUTH_USER_MODEL`. JWT-based API authentication. Client-side PIN convenience layer.

**Django side:**

- Set `AUTH_USER_MODEL = 'users.User'` in settings
- Install `djangorestframework-simplejwt`
- Configure token lifetimes: access token 15 minutes, refresh token 30 days
- Store refresh token in HttpOnly, SameSite=Strict cookie — never in localStorage
- Expose these endpoints:
  - `POST /api/auth/login/` — email or mobile + password → access + refresh tokens
  - `POST /api/auth/refresh/` — reads HttpOnly cookie → new access token
  - `POST /api/auth/logout/` — clears HttpOnly cookie
  - `POST /api/auth/password-reset/request/` — sends reset email
  - `POST /api/auth/password-reset/confirm/` — validates HMAC token, sets new password
  - `POST /api/auth/first-login/set-password/` — for staff on first login

**Permission classes to write:**

```python
# users/permissions.py

class IsOwner(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'owner'

class IsStaff(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'staff'

class IsSupervisor(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'supervisor'

class IsOwnerOrStaff(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role in ['owner', 'staff']

class IsOwnerOrReadOnly(BasePermission):
    # Owner can write, others can only read
    ...
```

Apply these permission classes on every ViewSet — do not rely on Django's default permission model.

**PIN system (frontend only — no backend involvement):**

- After successful full login, React asks user if they want to set a PIN
- PIN is 4 digits, stored in `localStorage` under key `msme_pin_hash` as a bcrypt hash (use `bcryptjs` npm package — hash client-side, never send PIN to server)
- On subsequent app opens, if a valid refresh token cookie exists and a PIN hash is in localStorage, show PIN entry screen instead of full login
- On correct PIN entry, call `POST /api/auth/refresh/` silently to get a new access token
- PIN expires if refresh token cookie has expired (30 days inactivity) — fall back to full login
- PIN reset: clear localStorage entry, redirect to full login

---

### Module 11 — Audit Log

Build this immediately after Module 2. Every subsequent module writes to it.

**What to build:**

An append-only audit log service that every other module calls. No module should write to `AuditLog` directly — they must go through this service function:

```python
# notifications/services.py

def log_action(user, action_type, entity_type, entity_id, data_snapshot=None):
    AuditLog.objects.create(
        user=user,
        action_type=action_type,
        entity_type=entity_type,
        entity_id=entity_id,
        data_snapshot=data_snapshot or {}
    )
```

**Action types to define as constants:**

```python
# notifications/constants.py

STOCK_INWARD = 'stock_inward'
STOCK_OUTWARD = 'stock_outward'
FG_INWARD = 'fg_inward'
DISPATCH = 'dispatch'
ADJUSTMENT_FLAGGED = 'adjustment_flagged'
ADJUSTMENT_APPROVED = 'adjustment_approved'
ADJUSTMENT_REJECTED = 'adjustment_rejected'
ENTRY_DELETED = 'entry_deleted'
USER_INVITED = 'user_invited'
USER_DEACTIVATED = 'user_deactivated'
UM_ACCESS_GRANTED = 'um_access_granted'
UM_ACCESS_REVOKED = 'um_access_revoked'
REQUISITION_RAISED = 'requisition_raised'
REQUISITION_FULFILLED = 'requisition_fulfilled'
LOGIN = 'login'
PASSWORD_CHANGED = 'password_changed'
```

**API endpoints:**

- `GET /api/audit-log/` — owner only; supports query params: `?user_id=`, `?action_type=`, `?date_from=`, `?date_to=`
- `GET /api/audit-log/mine/` — any authenticated user; returns only their own entries
- No POST, PUT, PATCH, or DELETE endpoints. The model must have no update or delete in its ViewSet.

---

### Module 3 — User Management & RBAC

**What to build:**

Owner-controlled user account lifecycle. Invitation email via Resend.

**Endpoints:**

- `GET /api/users/` — owner only; list all users
- `POST /api/users/invite/` — owner only; creates inactive user, sends invitation email
- `PATCH /api/users/{id}/deactivate/` — owner only; sets `is_active=False`, invalidates all tokens for that user
- `PATCH /api/users/{id}/toggle-um-access/` — owner only; flips `um_access_granted` on a supervisor (returns 400 if user is not a supervisor)
- `PATCH /api/users/{id}/reset-password/` — owner (or supervisor with `um_access_granted=True`) can set a temporary password; target must be a staff user

**Invitation flow:**

1. Owner POSTs `{name, email, role}` to `/api/users/invite/`
2. Backend creates `User` with `is_active=False`, random temporary password, `force_password_change=True` flag
3. Backend generates a signed HMAC token (use Django's `signing.dumps`) valid for 48 hours containing the user's ID
4. Resend sends the invitation email with the setup link
5. New user clicks link → frontend shows set-password screen → POST to `/api/auth/first-login/set-password/` with token + new password → user activated
6. Write `USER_INVITED` to AuditLog

**Supervisor UM access rules (enforce server-side):**

- `toggle-um-access` only works if target user `role == 'supervisor'`
- When a supervisor with `um_access_granted=True` calls `invite` or `reset-password`, they can only target users with `role == 'staff'` — 403 if they target a supervisor or owner

---

### Module 5 — Item Catalog & Supplier Master

**What to build:**

Full CRUD for items and suppliers. Owner can write; staff and supervisors can only read (for dropdown population in transaction screens).

**Item endpoints:**

- `GET /api/items/` — all authenticated users; returns items annotated with `current_balance`
- `POST /api/items/` — owner only
- `PATCH /api/items/{id}/` — owner only
- `DELETE /api/items/{id}/` — owner only; soft delete (`is_active=False`), never hard delete

**Supplier endpoints:**

- `GET /api/suppliers/` — all authenticated users (staff need it for inward entry dropdown)
- `POST /api/suppliers/` — owner only
- `PATCH /api/suppliers/{id}/` — owner only
- `DELETE /api/suppliers/{id}/` — owner only; soft delete

**Validation:**

- Item `unit` must be one of: `kg`, `litre`, `metre`, `piece`, `box`, `number`, or a custom string up to 20 characters
- Item `reorder_level` must be >= 0
- Duplicate item names within the same installation should return a 400 with a clear error message
- Supplier phone: if provided, validate as a string (do not enforce format — international numbers vary)

---

### Module 13 — Business Profile & App Shell

**What to build:**

Business profile management and the full React application shell.

**Backend endpoint:**

- `GET /api/business/` — returns the single Business record (there will always be exactly one)
- `PATCH /api/business/` — owner only; update company name, address, GSTIN
- `POST /api/business/logo/` — owner only; accepts multipart upload, stores to Supabase Storage, updates `logo_url` on Business record

**Frontend app shell:**

Build the full React routing structure and navigation before building any feature page. All subsequent modules drop their pages into this shell.

Navigation structure by role:

```
Owner navigation:
  Dashboard | Stock | Items | Suppliers | Requisitions | Adjustments | Audit Log | Settings

Staff navigation:
  Stock In | Stock Out | Finished Goods | Dispatch | Current Stock | My Activity

Supervisor navigation:
  Raise Requisition | My Requisitions | Material Stock View
```

Shell requirements:
- React Router v6 with protected routes (redirect to `/login` if no valid token)
- Role-aware route guards — staff visiting `/audit-log` get redirected to their home
- Mobile bottom navigation bar (5 tabs max, most-used actions) for staff and supervisor
- Desktop left sidebar for owner
- Global notification badge on owner nav showing count of: pending adjustments + items below reorder level
- Empty state components and a global error boundary
- Axios instance in `src/api/client.js` with:
  - `baseURL` from `VITE_API_BASE_URL` environment variable
  - Request interceptor that attaches `Authorization: Bearer {accessToken}` from Zustand store
  - Response interceptor that calls `POST /api/auth/refresh/` once on 401, retries the original request, and redirects to login if refresh also fails

**Design system — apply the design brief from context files:**

Implement as Tailwind CSS configuration:

```javascript
// tailwind.config.js
theme: {
  extend: {
    colors: {
      bg: '#F5F2ED',
      surface: '#FEFCF9',
      border: '#DDD8CF',
      text: { DEFAULT: '#1C1A17', muted: '#7A7269' },
      primary: '#1A6B4A',
      accent: '#C4521A',
      success: '#1D8A5A',
      warning: '#B07012',
      danger: '#B53A2A',
    },
    fontFamily: {
      heading: ['"DM Sans"', 'sans-serif'],
      body: ['"IBM Plex Sans"', 'sans-serif'],
      mono: ['"IBM Plex Mono"', 'monospace'],
    }
  }
}
```

Load both Google Fonts in `index.html`.

Stock status badge component (used everywhere):

```jsx
// components/StockStatusBadge.jsx
// Props: balance (number), reorderLevel (number)
// Green if balance >= reorderLevel
// Amber if balance >= reorderLevel * 0.8 AND balance < reorderLevel
// Red if balance < reorderLevel * 0.8
// All transitions animate over 300ms ease-out
```

---

### Module 6 — Stock Transaction Entry

**What to build:**

The highest-frequency feature. Staff enter all four movement types here. Must be fast, mobile-optimised, offline-tolerant.

**Endpoints:**

- `POST /api/transactions/` — staff and owner; creates StockTransaction atomically
- `GET /api/transactions/` — owner sees all; staff/supervisor see their own; supports `?item_id=`, `?type=`, `?date_from=`, `?date_to=`
- `DELETE /api/transactions/{id}/` — owner only; sets `is_deleted=True`, logs `ENTRY_DELETED` to AuditLog, does NOT physically delete

**Serializer validation (enforce all of these):**

```python
def validate(self, data):
    # Quantity must be positive
    if data['quantity'] <= 0:
        raise ValidationError({'quantity': 'Must be greater than zero'})

    # Wastage reason mandatory
    if data.get('purpose') == 'wastage' and not data.get('wastage_reason'):
        raise ValidationError({'wastage_reason': 'Required when purpose is wastage'})

    # Supplier required for inward
    if data['type'] == 'inward' and not data.get('supplier'):
        raise ValidationError({'supplier': 'Required for inward stock entries'})

    # Purpose required for outward
    if data['type'] == 'outward' and not data.get('purpose'):
        raise ValidationError({'purpose': 'Required for outward stock entries'})

    return data
```

**Atomic write — use database transactions:**

```python
from django.db import transaction as db_transaction

@db_transaction.atomic
def create(self, validated_data):
    transaction = StockTransaction.objects.create(**validated_data)
    log_action(
        user=self.context['request'].user,
        action_type=validated_data['type'],
        entity_type='StockTransaction',
        entity_id=transaction.id,
        data_snapshot={'item': str(transaction.item_id),
                       'quantity': str(transaction.quantity),
                       'type': transaction.type}
    )
    # Trigger low-stock check asynchronously
    check_low_stock.delay(str(transaction.item_id))
    return transaction
```

**Frontend — offline queue:**

```javascript
// utils/offlineQueue.js

const QUEUE_KEY = 'msme_offline_queue'
const MAX_QUEUE_SIZE = 50

export function enqueue(entry) {
  const queue = getQueue()
  if (queue.length >= MAX_QUEUE_SIZE) {
    throw new Error('QUEUE_FULL')
  }
  queue.push({ ...entry, localId: crypto.randomUUID(), queuedAt: Date.now() })
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
}

export function getQueue() {
  return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]')
}

export function removeFromQueue(localId) {
  const queue = getQueue().filter(e => e.localId !== localId)
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
}

export async function syncQueue(apiClient) {
  const queue = getQueue()
  for (const entry of queue) {
    try {
      await apiClient.post('/api/transactions/', entry)
      removeFromQueue(entry.localId)
    } catch (err) {
      if (err.response?.status >= 400 && err.response?.status < 500) {
        // Validation error — remove from queue, cannot be retried
        removeFromQueue(entry.localId)
      }
      // Network error — leave in queue, retry next time
    }
  }
}
```

Call `syncQueue` on: app mount, network online event (`window.addEventListener('online', ...)`), and after each successful manual entry.

Show a non-intrusive sync indicator in the app shell when `getQueue().length > 0`.

**Confirmation screen:**

Every transaction entry form must show a confirmation screen before calling the API (or enqueuing). The confirmation screen shows: Item name, Quantity + unit, Type/purpose, Supplier or customer if applicable, Date. Two buttons: Confirm (proceeds) and Edit (goes back). This screen must be a separate React component, not a modal — it replaces the form view.

---

### Module 8 — Stock Adjustment (Flag & Approve)

**Endpoints:**

- `POST /api/adjustments/` — staff only; creates adjustment with `status=pending`; captures `system_balance` at time of flag by running the balance annotation query on the item
- `GET /api/adjustments/` — owner sees all; staff see their own
- `PATCH /api/adjustments/{id}/approve/` — owner only; atomically creates a corrective StockTransaction and sets status to approved
- `PATCH /api/adjustments/{id}/reject/` — owner only; sets status to rejected, no balance change

**Approval atomic operation:**

```python
@db_transaction.atomic
def approve(self, request, pk):
    adjustment = get_object_or_404(StockAdjustment, pk=pk, status='pending')
    difference = adjustment.physical_count - adjustment.system_balance

    if difference != 0:
        # Create a corrective transaction
        transaction_type = 'inward' if difference > 0 else 'outward'
        StockTransaction.objects.create(
            item=adjustment.item,
            user=request.user,
            type=transaction_type,
            purpose='other',
            quantity=abs(difference),
            transaction_date=date.today(),
        )

    adjustment.status = 'approved'
    adjustment.reviewed_by = request.user
    adjustment.reviewed_at = now()
    adjustment.save()

    log_action(user=request.user, action_type=ADJUSTMENT_APPROVED,
               entity_type='StockAdjustment', entity_id=adjustment.id,
               data_snapshot={'difference': str(difference)})

    check_low_stock.delay(str(adjustment.item_id))
    return Response({'status': 'approved'})
```

---

### Module 9 — Low-Stock Alert Engine

**What to build:**

Async Celery task triggered after every balance-modifying operation. Sends in-app notification and email.

**Celery setup:**

```python
# config/celery.py
import os
from celery import Celery
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.production')
app = Celery('msme_inventory')
app.config_from_object('django.conf:settings', namespace='CELERY')
app.autodiscover_tasks()
```

```python
# config/settings/base.py
CELERY_BROKER_URL = env('UPSTASH_REDIS_URL')
CELERY_RESULT_BACKEND = env('UPSTASH_REDIS_URL')
CELERY_TASK_SERIALIZER = 'json'
CELERY_TIMEZONE = 'Asia/Kolkata'
```

**Task:**

```python
# notifications/tasks.py

@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def check_low_stock(self, item_id):
    try:
        item = Item.objects.annotate_balance().get(id=item_id, is_active=True)
        if item.reorder_level > 0 and item.current_balance < item.reorder_level:
            owner = User.objects.get(role='owner')

            # In-app notification
            NotificationLog.objects.create(
                recipient=owner,
                notification_type='low_stock',
                message=f'{item.name} is below reorder level. '
                        f'Current: {item.current_balance} {item.unit}, '
                        f'Reorder at: {item.reorder_level} {item.unit}'
            )

            # Email
            send_low_stock_email.delay(
                owner_email=owner.email,
                item_name=item.name,
                current_balance=str(item.current_balance),
                reorder_level=str(item.reorder_level),
                unit=item.unit
            )
    except Exception as exc:
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=120)
def send_low_stock_email(self, owner_email, item_name,
                          current_balance, reorder_level, unit):
    try:
        import resend
        resend.api_key = settings.RESEND_API_KEY
        resend.Emails.send({
            'from': settings.EMAIL_FROM_ADDRESS,
            'to': owner_email,
            'subject': f'Low stock alert: {item_name}',
            'html': render_to_string('emails/low_stock_alert.html', {
                'item_name': item_name,
                'current_balance': current_balance,
                'reorder_level': reorder_level,
                'unit': unit,
            })
        })
    except Exception as exc:
        raise self.retry(exc=exc)
```

**Frontend — notification polling:**

Since this is a single-tenant deployment without Supabase Realtime (each business has their own Supabase project making WebSocket subscription setup more complex to automate), poll for unread notifications instead:

- `GET /api/notifications/` — returns unread `NotificationLog` entries for authenticated user
- `PATCH /api/notifications/{id}/read/` — marks as read
- Poll every 30 seconds using TanStack Query's `refetchInterval: 30000` on the owner dashboard
- Show unread count badge in owner navigation

Add Supabase Realtime subscription as an enhancement once the base polling is verified working.

---

### Module 7 — Material Requisition Flow

**Endpoints:**

- `POST /api/requisitions/` — supervisor only; creates with `status=pending`; triggers in-app notification to all staff users
- `GET /api/requisitions/` — owner sees all; supervisor sees their own; staff see all pending
- `PATCH /api/requisitions/{id}/fulfil/` — staff only; atomically creates the linked StockTransaction (outward, production_issue) and sets status to fulfilled; triggers in-app notification to the raising supervisor
- `PATCH /api/requisitions/{id}/cancel/` — supervisor who raised it, or owner; sets status to cancelled

**Notification on raise:**

```python
@db_transaction.atomic
def create(self, validated_data):
    requisition = MaterialRequisition.objects.create(**validated_data)
    # Notify all active staff
    staff_users = User.objects.filter(role='staff', is_active=True)
    NotificationLog.objects.bulk_create([
        NotificationLog(
            recipient=staff,
            notification_type='requisition_raised',
            message=f'Material requested: {requisition.item.name}, '
                    f'{requisition.quantity_requested} {requisition.item.unit}'
        )
        for staff in staff_users
    ])
    log_action(...)
    return requisition
```

---

### Module 10 — Daily Summary Email (Cron)

**Celery Beat task:**

```python
# config/celery.py — add beat schedule
app.conf.beat_schedule = {
    'daily-summary-email': {
        'task': 'notifications.tasks.send_daily_summary',
        'schedule': crontab(hour=8, minute=0),
        'options': {'timezone': 'Asia/Kolkata'}
    },
}
```

```python
@shared_task
def send_daily_summary():
    owner = User.objects.filter(role='owner', is_active=True).first()
    if not owner:
        return

    yesterday = date.today() - timedelta(days=1)

    items_below_reorder = Item.objects.annotate_balance().filter(
        is_active=True,
        reorder_level__gt=0,
        current_balance__lt=F('reorder_level')
    )

    yesterday_movements = StockTransaction.objects.filter(
        transaction_date=yesterday,
        is_deleted=False
    ).values('type').annotate(count=Count('id'))

    pending_requisitions = MaterialRequisition.objects.filter(
        status='pending'
    ).count()

    # Suppression rule — send nothing if nothing noteworthy
    if not items_below_reorder.exists() and pending_requisitions == 0:
        return

    # Send via Resend
    send_daily_summary_email.delay(
        owner_email=owner.email,
        items_below_reorder=list(
            items_below_reorder.values('name', 'current_balance',
                                       'reorder_level', 'unit')
        ),
        yesterday_movements=list(yesterday_movements),
        pending_requisitions=pending_requisitions,
    )
```

---

### Module 12 — Owner Dashboard & Stock View

**Endpoints:**

- `GET /api/dashboard/summary/` — owner only; returns aggregated counts: total active items, items below reorder (with names), items approaching reorder (within 20% of threshold), pending adjustments count, pending requisitions count, recent 10 transactions
- `GET /api/stock/current/` — all authenticated users; returns all active items with `current_balance` annotation; supports `?search=` and `?category=`

**Dashboard frontend:**

- Owner landing page after login
- 4 metric cards: Total Items, Below Reorder (red badge), Approaching Reorder (amber badge), Pending Actions
- Full item list below with colour-coded `StockStatusBadge` per item
- Recent transactions feed (last 10)
- TanStack Query with `refetchInterval: 30000` (30-second polling) for live-ish updates
- Notification bell in header showing unread count; dropdown shows last 5 unread notifications

---

### Module 4 — Onboarding Wizard

Build this last. It wraps Modules 2, 3, 5, and 6 into a guided first-run experience.

**Logic:**

Add `wizard_completed` boolean field to `Business` model (add via migration after Module 1). Default `False`.

After owner login, check `GET /api/business/` — if `wizard_completed=False`, redirect to `/onboarding` regardless of what URL they tried to visit.

**4-step wizard:**

- Step 1: Business profile (name required, logo + GSTIN optional) → `PATCH /api/business/`
- Step 2: Add first item (calls `POST /api/items/`) — cannot proceed without saving at least one item
- Step 3: Add first supplier (calls `POST /api/suppliers/`) — cannot proceed without saving at least one supplier
- Step 4: Invite team (calls `POST /api/users/invite/`) — skippable; owner can click "I'll do this later"

On wizard completion: `PATCH /api/business/` with `{wizard_completed: true}`. Redirect to dashboard with a congratulations banner and a highlighted "Record your first stock entry" button linking to `/stock/in`.

Wizard state (current step, partial form data) is stored in `sessionStorage` so it survives page refreshes but not browser closes. If wizard is incomplete and owner logs out and back in, they return to the step they left at.

---

## Environment variables

**Backend `.env.example`:**

```
DJANGO_SECRET_KEY=
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1

DATABASE_URL=postgresql://user:password@host:5432/dbname

UPSTASH_REDIS_URL=rediss://...

RESEND_API_KEY=
EMAIL_FROM_ADDRESS=noreply@yourdomain.com

SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_KEY=

FRONTEND_URL=http://localhost:5173

DJANGO_SETTINGS_MODULE=config.settings.development
```

**Frontend `.env.example`:**

```
VITE_API_BASE_URL=http://localhost:8000
```

---

## Requirements files

**`backend/requirements.txt`:**

```
Django==4.2.13
djangorestframework==3.15.1
djangorestframework-simplejwt==5.3.1
django-environ==0.11.2
django-cors-headers==4.3.1
psycopg2-binary==2.9.9
celery==5.3.6
redis==5.0.4
resend==0.7.0
supabase==2.3.4
Pillow==10.3.0
gunicorn==22.0.0
whitenoise==6.7.0
```

**`frontend/package.json` dependencies:**

```json
{
  "dependencies": {
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "react-router-dom": "^6.23.0",
    "@tanstack/react-query": "^5.40.0",
    "zustand": "^4.5.2",
    "axios": "^1.7.2",
    "bcryptjs": "^2.4.3",
    "date-fns": "^3.6.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.0",
    "autoprefixer": "^10.4.19",
    "postcss": "^8.4.38",
    "tailwindcss": "^3.4.4",
    "vite": "^5.2.12"
  }
}
```

---

## Local development setup

Create `docker-compose.yml` for local development only:

```yaml
version: '3.9'
services:
  db:
    image: postgres:15
    environment:
      POSTGRES_DB: msme_inventory
      POSTGRES_USER: msme
      POSTGRES_PASSWORD: msme_local
    ports:
      - "5432:5432"

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

  backend:
    build: ./backend
    command: python manage.py runserver 0.0.0.0:8000
    volumes:
      - ./backend:/app
    ports:
      - "8000:8000"
    env_file: ./backend/.env
    depends_on:
      - db
      - redis

  celery:
    build: ./backend
    command: celery -A config worker --loglevel=info
    volumes:
      - ./backend:/app
    env_file: ./backend/.env
    depends_on:
      - db
      - redis

  celery-beat:
    build: ./backend
    command: celery -A config beat --loglevel=info
    volumes:
      - ./backend:/app
    env_file: ./backend/.env
    depends_on:
      - db
      - redis

  frontend:
    build: ./frontend
    command: npm run dev -- --host
    volumes:
      - ./frontend:/app
      - /app/node_modules
    ports:
      - "5173:5173"
```

---

## Build quality rules — follow without exception

**Never do any of the following:**

- Do not hardcode any secret, API key, or URL anywhere in code. Use environment variables exclusively.
- Do not use `tenant_id` anywhere. It does not exist in this architecture.
- Do not store computed stock balances as a database column. Always compute via annotation.
- Do not allow any DELETE endpoint to physically destroy rows. All deletes are soft (`is_deleted=True`).
- Do not write to AuditLog directly from views — always go through the `log_action` service function.
- Do not allow the offline queue to exceed 50 entries — enforce the limit before enqueuing and show the user a clear message.
- Do not skip the confirmation screen on any transaction entry — it is mandatory for all four movement types.
- Do not allow staff to see cost prices or rupee valuations. Filter these fields out in serializers based on `request.user.role`.
- Do not allow supervisors to call `approve` or `reject` on adjustments — enforce at permission class level, not just in view logic.

**Always do the following:**

- Wrap all multi-step database operations in `@db_transaction.atomic`.
- Return meaningful error messages from all serializer validations (not generic 400 errors).
- Use `select_related` and `prefetch_related` on all list endpoints to avoid N+1 queries.
- Test every permission boundary: write at least one test per role per endpoint verifying that unauthorised roles receive 403.
- Make all Celery tasks idempotent — they may be retried on failure.
- Use `django-environ` for all settings — no raw `os.environ.get` calls.
- Ensure `DEBUG=False` in production settings and `ALLOWED_HOSTS` is set from environment.
- Set `CORS_ALLOWED_ORIGINS` in Django settings from the `FRONTEND_URL` environment variable.
