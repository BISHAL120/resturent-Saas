# Subscription billing

Restaurant owners pay the platform subscription fee here. Guest food orders are
**not** paid online: the storefront uses the manual cash/card/wallet ledger in
`../payments`, which is unchanged.

Provider routing:

| Currency | Provider | Model |
| --- | --- | --- |
| BDT | UddoktaPay | One-time checkout; renewal is a new checkout |
| USD (and other non-BDT) | Paddle | Recurring subscription with hosted checkout |
| none / demo | manual | Seed/operator-activated; no online checkout |

## Why new invoice/event tables

The old guest-checkout `PaymentAttempt` / `PaymentEvent` models were tied to an
`Order` (`orderId` was required and part of the tenant index) and stored an
order-shaped attempt status. Billing is organization-scoped and has a different
lifecycle (`SubscriptionInvoice` pending → paid, periods, renewals) and a
different idempotency identity (`provider, eventId` plus invoice/subscription
links). Extending the order tables would have made `orderId` nullable, mixed two
money flows in one table and kept dead guest-checkout columns around, so they
were dropped and replaced with:

- `Subscription` — one row per organization, current plan/interval/status,
  provider refs, current period, trial end, grace end and `cancelledAt`.
- `SubscriptionInvoice` — one hosted checkout/transaction, amount/currency,
  provider ref, covered period and paid/failed status.
- `SubscriptionEvent` — raw webhook log, unique on `(provider, eventId)`.

## Trust rules

1. An invoice is paid only from
   - a Paddle webhook whose `Paddle-Signature` HMAC verified against the raw
     body, or
   - an UddoktaPay Verify Payment API success whose amount and currency match
     the invoice.
2. UddoktaPay has no webhook signature, so a callback/redirect only triggers a
   server-side verify call. Missing verify endpoint, network error, unknown
   status or amount mismatch leaves the invoice pending.
3. Redirects and unsigned payloads never change subscription state.
4. Paid invoices extend `currentPeriodEnd` from the later of now and the
   existing paid-through date.
5. Unknown/mismatched events are recorded (`rejected_mismatch`,
   `invoice_not_found`, …) and never change state. Logs mask ids and never
   include payloads or secrets.

## Lifecycle and gating

`getSubscriptionAccess(orgId)` (see `access.ts`) evaluates lazily on read:

| State | Access |
| --- | --- |
| trial / active before period end | `full` |
| trial or active period lapsed, inside grace | `grace` (writes allowed, warning) |
| past_due, inside grace | `grace` |
| cancelled before period end | `full` |
| cancelled after period end, inside grace | `read_only` |
| expired / after grace | `blocked` |

`read_only` and `blocked` block authenticated **mutations** with
`403 SUBSCRIPTION_EXPIRED`. Reads, auth and every `/api/v1/admin/billing/*`
route stay open so the owner can renew. Guest ordering and storefront reads are
never gated — guests keep ordering, the owner must renew to manage. There is no
background sweep: every request/webhook re-evaluates and lazily persists the
`past_due`/`expired` transition.

## Owner API

All routes are Admin-only and use the tenant resolved from the session/host;
the request never carries an organization id.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/admin/billing/plans` | Plan catalogue, prices, trial/grace |
| GET | `/api/v1/admin/billing/subscription` | Current subscription, access, invoices |
| POST | `/api/v1/admin/billing/checkout` | `{planKey, interval, region?, currency?}` → checkout URL |
| POST | `/api/v1/admin/billing/cancel` | Cancel at period end |

Provider webhooks/returns stay on the platform host:

- `POST /api/v1/payments/webhooks/paddle`
- `POST /api/v1/payments/webhooks/uddoktapay`
- `GET|POST /api/v1/payments/return/uddoktapay`

There is deliberately **no** manual activate/extend endpoint: this server has
no super-admin backdoor, so offline activation remains a seed/operator database
action.

## Plans

`plans.ts` holds clearly marked DEMO defaults (starter/growth/pro, monthly and
yearly, BDT and USD). Override the whole catalogue with `BILLING_PLANS_JSON` or
individual `BILLING_PLAN_<PLAN>_<INTERVAL>_<CURRENCY>` values. Paddle requires a
catalog recurring price id per plan/interval (`PADDLE_PRICE_*`); without one the
checkout returns `503 BILLING_PROVIDER_UNAVAILABLE`.

## Add a provider

1. Add `providers/<name>.ts` exporting a `PaymentProvider`.
2. Add the id to `PaymentProviderId` in `types.ts`.
3. Register it in `providers` and route it in `providerForCurrency` in
   `registry.ts`.
4. Add credentials to `src/config/env.ts` and `.env.example`.
5. Mount any raw-body webhook route before the JSON parser in `src/app.ts`.

Provider HTTP calls use the injectable `config.fetch` and a 10s timeout. Never
log API keys, signatures or raw secrets.
