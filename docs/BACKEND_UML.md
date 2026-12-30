# Backend UML

Six diagrams, from the big picture down. They render on GitHub and in any Mermaid viewer.

1. [Component overview](#1-component-overview): which parts exist and who talks to whom
2. [Data model (ER)](#2-data-model-er): the database tables
3. [Order state machine](#3-order-state-machine): allowed status changes
4. [Class diagram](#4-class-diagram): services, repositories and the payment interface
5. [Sequence: checkout → payment](#5-sequence-checkout--payment): one purchase end to end
6. [Sequence: admin "View storefront" sign-in handoff](#6-sequence-admin-view-storefront-sign-in-handoff): opening the storefront signed in as the admin

---

## 1. Component overview

```mermaid
flowchart LR
  Browser["Customer browser<br/>(storefront)"]
  AdminBrowser["Admin browser"]

  subgraph AdminApp["Admin app on Vercel (apps/admin, own origin)"]
    AdminPages["Admin pages + server actions<br/>(requireAdmin on every one;<br/>product create + image upload)"]
    Handoff["/storefront-handoff<br/>(POST, admin only)"]
  end

  subgraph Vercel["Storefront on Vercel (server)"]
    Pages["Server components<br/>(pages)"]
    Actions["Server actions<br/>(checkout from cart or Buy now, auth)"]
    Confirm["/auth/confirm<br/>(email links, admin handoff,<br/>link opened in another browser →<br/>email confirmed notice on sign-in)"]
    Webhook["/api/stripe/webhook"]
    Cron["/api/cron/release-expired<br/>(daily)"]
    Services["Services<br/>(business rules)"]
    Repos["Repositories<br/>(database access)"]
  end

  subgraph Supabase
    Auth["Auth<br/>(sign-in, JWT)"]
    DB[("Postgres<br/>tables + RLS + functions")]
    Storage["Storage<br/>(product images)"]
  end

  Stripe["Stripe<br/>(Checkout, refunds)"]

  Browser --> Pages
  Browser --> Actions
  AdminBrowser --> AdminPages
  AdminPages -- "shared src/ services" --> Services
  AdminBrowser -- "View storefront" --> Handoff
  Handoff -- "generateLink (service role)" --> Auth
  Handoff -- "303 with one-time token" --> Confirm
  Confirm -- "verifyOtp → session cookie" --> Auth
  Browser -- "pays on hosted page" --> Stripe
  Pages --> Repos
  Actions --> Services
  Webhook --> Services
  Cron --> Services
  Services --> Repos
  Services -- "PaymentGateway" --> Stripe
  Repos -- "user JWT (RLS applies)" --> DB
  Repos -- "service role (server only)" --> DB
  Actions --> Auth
  Services --> Storage
  Stripe -- "signed events" --> Webhook
```

---

## 2. Data model (ER)

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "has"
  PROFILES ||--o{ ORDERS : "places"
  CATEGORIES |o--o{ PRODUCTS : "groups"
  PRODUCTS ||--|| INVENTORY : "stock for"
  PRODUCTS ||--o{ STOCK_MOVEMENTS : "audited by"
  PRODUCTS ||--o{ ORDER_ITEMS : "sold as"
  ORDERS ||--|{ ORDER_ITEMS : "contains"
  ORDERS ||--|{ ORDER_STATUS_HISTORY : "timeline"
  ORDERS |o--o{ STRIPE_EVENTS : "processed for"
  PROFILES |o--o{ STOCK_MOVEMENTS : "actor"
  PROFILES |o--o{ ORDER_STATUS_HISTORY : "actor"

  PROFILES {
    uuid id PK "= auth.users.id"
    text email
    text display_name "only column a customer may update"
    app_role role "customer | admin"
  }
  CATEGORIES {
    uuid id PK
    text slug UK
    text name
    int sort_order
  }
  PRODUCTS {
    uuid id PK
    text sku UK
    text name
    text description
    int price_minor "pence"
    text currency
    text image_path
    bool active
    uuid category_id FK
  }
  INVENTORY {
    uuid product_id PK, FK
    int on_hand "CHECK >= 0"
  }
  STOCK_MOVEMENTS {
    bigint id PK
    uuid product_id FK
    int delta
    int on_hand_after
    enum reason "initial_stock | admin_adjustment | order_reserved | order_released"
    text reference
    uuid actor_id FK
    timestamptz created_at
  }
  ORDERS {
    uuid id PK
    uuid user_id FK
    text customer_email "snapshot"
    order_status status
    int total_minor
    text currency
    text stripe_checkout_session_id UK
    text stripe_payment_intent_id UK
    text stripe_refund_id
    timestamptz refund_requested_at
    timestamptz reservation_expires_at
  }
  ORDER_ITEMS {
    uuid id PK
    uuid order_id FK
    uuid product_id FK
    text sku "snapshot"
    text product_name "snapshot"
    int unit_price_minor "snapshot"
    int quantity "1-100"
    int line_total_minor "generated"
  }
  ORDER_STATUS_HISTORY {
    bigint id PK
    uuid order_id FK
    order_status from_status
    order_status to_status
    enum source "customer (own cancel) | admin | stripe_webhook | system (cron, lazy expiry)"
    uuid actor_id FK
    text note
  }
  STRIPE_EVENTS {
    text id PK "Stripe event id = idempotency key"
    text type
    uuid order_id FK
    text outcome "applied | noop | conflict | ignored"
  }
```

RLS is enabled on every table. Writes to inventory, stock_movements, orders and the history tables
happen only inside `SECURITY DEFINER` database functions (`create_order`, `admin_adjust_stock`,
`apply_stripe_event`, …), so every stock change is logged and every status change is validated.

---

## 3. Order state machine

```mermaid
stateDiagram-v2
  [*] --> pending_payment : create_order()<br/>stock decremented
  pending_payment --> paid : Stripe webhook only<br/>(completed / succeeded)
  pending_payment --> cancelled : session expired / payment_failed /<br/>customer or admin cancel / cron /<br/>lazy expiry in create_order (sessionless orders)<br/>stock released
  paid --> fulfilled : admin
  paid --> refunded : charge.refunded webhook<br/>(after admin refund)
  fulfilled --> [*]
  cancelled --> [*]
  refunded --> [*]
```

Every other transition is rejected inside the database (`order_transition_allowed`).

Expired reservations are released three ways: Stripe's `checkout.session.expired` webhook (normal
path), **lazily inside `create_order`** (it first cancels the buyer's own expired pending orders and any
expired orders holding products in the cart, before the pending-cap check and before locking
inventory), and the daily cron as a final backstop. Each cancellation is recorded in
`order_status_history` with its source: `customer` when customers cancel their own order, `admin`,
`stripe_webhook`, or `system` (cron, lazy expiry, checkout compensation).

---

## 4. Class diagram

```mermaid
classDiagram
  direction LR

  class PaymentGateway {
    <<interface>>
    +createCheckoutSession(input) CheckoutSessionRef
    +getCheckoutSessionState(sessionId) CheckoutSessionState
    +getOpenCheckoutUrl(sessionId) string
    +expireCheckoutSession(sessionId) ExpireSessionResult
    +getCompletedPayment(sessionId) CompletedPayment
    +getPaymentIntentOrderId(paymentIntentId) string
    +refundPayment(orderId, paymentIntentId) RefundRef
  }
  class StripePaymentGateway {
    -stripe: Stripe
    -findFullRefund(paymentIntentId) RefundRef
  }
  PaymentGateway <|.. StripePaymentGateway

  class ImageStorage {
    <<interface>>
    +upload(productId, file) string
    +remove(path) void
  }
  class SupabaseProductImageStorage
  ImageStorage <|.. SupabaseProductImageStorage

  class CheckoutService {
    +startCheckout(user, lines) StartedCheckout
    +abandonCheckout(user, orderId) AbandonOutcome
    +retryCheckout(user, orderId) StartedCheckout
    +resumeCheckout(user, orderId) ResumeCheckoutResult
    -compensate(orderId, sessionId) void
  }
  class AdminOrderService {
    +fulfil(orderId, note) void
    +cancel(orderId, note) void
    +refund(orderId) RefundRequestOutcome
  }
  class AdminProductService {
    +create(input) string
    +update(productId, patch) void
    +setActive(productId, active) void
    +adjustStock(productId, delta, reason) number
    +replaceImage(productId, file) string
  }
  class ReservationExpiryService {
    +releaseExpired() ReservationExpirySummary
  }
  class StripeWebhookProcessor {
    -handlers: Map~type, StripeEventHandler~
    +process(event) WebhookProcessingResult
    -handleRedelivery(event, handler)
    -onConflict(event, resolved)
  }

  class StripeEventHandler {
    <<interface>>
    +eventTypes: Type[]
    +resolve(event) ResolvedEventAction
  }
  class TypedStripeEventHandler~T~ {
    <<abstract>>
    #handle(event)* ResolvedEventAction
  }
  StripeEventHandler <|.. TypedStripeEventHandler
  TypedStripeEventHandler <|-- CheckoutSessionPaidHandler
  TypedStripeEventHandler <|-- CheckoutSessionCancelHandler
  TypedStripeEventHandler <|-- PaymentIntentSucceededHandler
  TypedStripeEventHandler <|-- PaymentIntentFailedHandler
  TypedStripeEventHandler <|-- ChargeRefundedHandler

  class CatalogRepository {
    +listActive()
    +listCategories()
    +listShopCategories()
    +getById(id)
    +getByIds(ids)
  }
  class CustomerOrderRepository {
    +create(items) string
    +listForUser(userId)
    +getForUser(userId, orderId)
  }
  class OrderLookup {
    <<interface>>
    +findById(orderId)
    +findByPaymentIntentId(paymentIntentId)
  }
  class SystemOrderRepository {
    +findExpiredPending(now, limit)
    +attachCheckoutSession(orderId, sessionId)
    +cancel(orderId, note, refundedPaymentIntentId?, cancelledBy?)
    +deferExpiryCheck(orderIds)
  }
  OrderLookup <|.. SystemOrderRepository
  class StripeEventRepository {
    +isProcessed(eventId) bool
    +recordedOutcome(eventId) string
    +apply(input) ApplyStripeEventResult
  }
  class AdminOrderRepository {
    +list(filters: status, orderId, shortId, emailContains) OrderListPage
    +findById(id) AdminOrderDetail
    +updateStatus(orderId, to, note)
    +requestRefund(orderId)
    +recordRefundRequest(orderId, refundId)
  }
  class AdminProductRepository {
    +list() AdminProduct[]
    +findById(id)
    +create(input) string
    +update(id, patch)
    +adjustStock(productId, delta, note) number
  }

  CheckoutService --> CatalogRepository
  CheckoutService --> CustomerOrderRepository
  CheckoutService --> SystemOrderRepository
  CheckoutService --> PaymentGateway
  AdminOrderService --> AdminOrderRepository
  AdminOrderService --> PaymentGateway
  AdminProductService --> AdminProductRepository
  AdminProductService --> ImageStorage
  ReservationExpiryService --> SystemOrderRepository
  ReservationExpiryService --> PaymentGateway
  StripeWebhookProcessor --> StripeEventRepository
  StripeWebhookProcessor --> OrderLookup
  StripeWebhookProcessor --> PaymentGateway
  StripeWebhookProcessor o-- StripeEventHandler : registry
  PaymentIntentFailedHandler --> OrderLookup
  PaymentIntentFailedHandler --> PaymentGateway
  ChargeRefundedHandler --> OrderLookup
  ChargeRefundedHandler --> PaymentGateway
```

Errors share one hierarchy, mapped to user-safe `ActionResult`s by `runAction`:

```mermaid
classDiagram
  Error <|-- DomainError
  DomainError <|-- NotAuthenticatedError
  DomainError <|-- NotAuthorizedError
  DomainError <|-- ValidationError
  ValidationError <|-- UniqueViolationError
  ValidationError <|-- DuplicateSkuError
  DomainError <|-- InsufficientStockError
  DomainError <|-- InvalidTransitionError
  DomainError <|-- PaymentProviderError
  class DomainError {
    +code: DomainErrorCode
    +details: Record
  }
```

**SOLID in this design**

- **Single responsibility:** services hold business rules, repositories only talk to the database,
  handlers only translate one Stripe event type into an order action.
- **Open/closed:** a new Stripe event type means a new handler class registered with the
  processor. The processor itself doesn't change.
- **Liskov substitution:** every handler can stand in for `StripeEventHandler`.
- **Interface segregation:** handlers depend on the narrow `OrderLookup` interface, not the whole
  `SystemOrderRepository`.
- **Dependency inversion:** services depend on `PaymentGateway` and `ImageStorage` interfaces;
  Stripe and Supabase Storage are swappable implementations.

---

## 5. Sequence: checkout → payment

```mermaid
sequenceDiagram
  autonumber
  actor C as Customer
  participant A as startCheckoutAction
  participant S as CheckoutService
  participant DB as Postgres (create_order)
  participant ST as Stripe
  participant W as Webhook + Processor

  C->>A: cart lines, or one line from Buy now<br/>(product ids + quantities only)
  A->>A: requireUser()
  A->>S: startCheckout(user, lines)
  S->>DB: create_order(items)
  Note over DB: one transaction:<br/>per-user advisory lock<br/>release expired reservations (own + same products,<br/>orders with a Stripe session left to webhook/cron<br/>until 24 h past expiry, inventory locked in id order)<br/>check pending cap (max 3)<br/>lock inventory rows FOR UPDATE (id order)<br/>check stock, price from DB<br/>insert order + items, decrement stock,<br/>log stock_movements
  DB-->>S: order_id (pending_payment)
  S->>ST: create Checkout Session (DB prices, 31 min)
  ST-->>S: session id + url
  S->>DB: attach_checkout_session
  S-->>C: redirect to Stripe
  C->>ST: pays (4242…)
  ST->>W: checkout.session.completed (signed)
  W->>W: verify signature
  W->>DB: apply_stripe_event(event id, mark_paid, amount)
  Note over DB: one transaction:<br/>lock order row first (consistent lock order)<br/>insert event id (ON CONFLICT DO NOTHING)<br/>check amount/currency<br/>pending_payment → paid + history row
  DB-->>W: applied (or duplicate on replay)
  W-->>ST: 200
  C->>C: success page reads status → "Paid"

  alt card declined / session expired
    ST->>W: payment_failed / session.expired
    W->>ST: expire session (if still open)
    W->>DB: apply_stripe_event(cancel)
    Note over DB: pending_payment → cancelled<br/>stock released + order_released movement
    C->>A: Back to /cart (cancel_url)
    A-->>C: "payment declined" notice + Try again<br/>(retryCheckout: new order, same items)
  end
```

---

## 6. Sequence: admin "View storefront" sign-in handoff

The admin console and the storefront are separate origins with separate session cookies. "View storefront"
signs the admin in on the storefront as the same account, without a password, using a single-use token.

```mermaid
sequenceDiagram
  autonumber
  actor AD as Admin
  participant AC as Admin app (/storefront-handoff)
  participant SA as Supabase Auth
  participant SF as Storefront (/auth/confirm)

  AD->>AC: POST (form, new tab)
  AC->>AC: Origin must be the admin origin<br/>session user must be role = admin
  AC->>SA: admin.generateLink(magiclink, own email)<br/>(service role, no email sent)
  SA-->>AC: hashed token (single use, short-lived)
  AC-->>AD: 303 → storefront /auth/confirm?token_hash=…&type=magiclink
  AD->>SF: GET /auth/confirm
  SF->>SA: verifyOtp(token_hash)
  SA-->>SF: session
  SF-->>AD: storefront session cookie, redirect to /
  Note over AD,SF: New storefront tabs reuse that cookie.<br/>Admin CSP form-action allows only self + the storefront origin.
```

