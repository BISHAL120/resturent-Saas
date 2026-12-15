# Subscription billing

Restaurant owners pay the SaaS subscription fee to the platform through a hosted
provider. This is **owner billing**, not guest food payment: guest orders stay
on the manual cash/card/wallet ledger and are never sent to UddoktaPay or
Paddle.

The server implementation lives in
[`resto-server/src/modules/billing/`](./resto-server/src/modules/billing/README.md).
The client screens (plan chooser, billing history, checkout redirect) are
served from `resto-client` and use the endpoints below.

## Who pays what

| Payer | Currency | Provider | Flow |
| --- | --- | --- | --- |
| Restaurant owner (Bangladesh) | BDT | UddoktaPay | One-time checkout per period; renewal is a new checkout |
| Restaurant owner (global) | USD | Paddle | Hosted checkout + recurring subscription webhooks |
| Demo / offline | — | manual | Seeded or operator-activated subscription; no checkout |

No provider keys are required to run the demo: the seed creates an active
`growth` subscription plus one settled manual invoice. Starting a hosted
checkout without provider keys returns `503 BILLING_PROVIDER_UNAVAILABLE`.

## Plans

`resto-server/src/modules/billing/plans.ts` ships **DEMO** prices for
`starter`, `growth` and `pro`, monthly and yearly, in BDT and USD. They are
placeholders, not final prices. Override them before launch:

- `BILLING_PLANS_JSON` — full catalogue as JSON (highest precedence), or
- individual `BILLING_PLAN_<PLAN>_<INTERVAL>_<CURRENCY>` values, plus
- `BILLING_TRIAL_DAYS` and `BILLING_GRACE_DAYS`.

All amounts are integer minor units (BDT poisha, USD cents). Paddle needs a
catalog recurring price id per plan/interval via `PADDLE_PRICE_*`.

Example JSON (also shows provider price ids):

```json
[
  {
    "key": "growth",
    "name": "Growth",
    "description": "For busy restaurants.",
    "features": ["Multiple locations", "Kitchen display"],
    "trialDays": 14,
    "graceDays": 7,
    "prices": {
      "monthly": {
        "BDT": { "amountMinor": 400000, "paddlePriceId": null },
        "USD": { "amountMinor": 7900, "paddlePriceId": "pri_01h..." }
      },
      "yearly": {
        "BDT": { "amountMinor": 4000000, "paddlePriceId": null },
        "USD": { "amountMinor": 79000, "paddlePriceId": "pri_01h..." }
      }
    }
  }
]
```

## Owner API

All endpoints are Admin-only and org-scoped from the session; no endpoint
accepts an organization id.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/admin/billing/plans` | Plans, prices, trial/grace days |
| `GET` | `/api/v1/admin/billing/subscription` | Subscription, access state, invoices |
| `POST` | `/api/v1/admin/billing/checkout` | `{planKey, interval, region?, currency?}` → `{checkoutUrl}` |
| `POST` | `/api/v1/admin/billing/cancel` | Cancel at period end |

`region` is `BD` or `GLOBAL`; explicit `currency` wins. BDT routes to
UddoktaPay, everything else to Paddle. The selection is by requested currency,
not the owner's location.

The checkout response is always `pending`. The client redirects the browser to
`checkoutUrl`; the invoice becomes `paid` only from a verified webhook (or the
UddoktaPay verify call triggered by its return/webhook).

## Provider environment variables

### Server (`resto-server/.env`)

Copy `resto-server/.env.example`. Empty provider values disable that gateway;
the trial/demo subscription is unaffected.

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `PAYMENTS_PUBLIC_BASE_URL` | yes for hosted checkout | empty | Public API origin used to build webhook/return URLs. Providers cannot reach `localhost`; use a tunnel or staging host. |
| `BILLING_CLIENT_RETURN_URL` | no | empty | Client billing page to redirect to after an UddoktaPay return. |
| `UDDOKTAPAY_BASE_URL` | BDT | empty | Your own UddoktaPay installation or sandbox origin. |
| `UDDOKTAPAY_API_KEY` | BDT | empty | Brand key with `payment:checkout` + `payment:verify`. |
| `UDDOKTAPAY_CHECKOUT_PATH` | no | `/api/checkout-v2` | Dashboard → Show API Endpoints. |
| `UDDOKTAPAY_VERIFY_PATH` | no | `/api/verify-payment` | Dashboard → Show API Endpoints. |
| `PADDLE_API_KEY` | USD | empty | Paddle → Developer Tools → Authentication. |
| `PADDLE_WEBHOOK_SECRET` | USD | empty | Notification destination signing secret. |
| `PADDLE_ENVIRONMENT` | no | `sandbox` | `sandbox` or `live`. |
| `PADDLE_TAX_CATEGORY` | no | `standard` | Confirm the correct SaaS/digital-goods tax category in Paddle. |
| `PADDLE_WEBHOOK_TOLERANCE_SECONDS` | no | `300` | Replay window for `Paddle-Signature`. |
| `PADDLE_PRICE_<PLAN>_<INTERVAL>` | USD | empty | Catalog recurring price id. Without it the plan cannot use Paddle. |

## Webhook URLs to register

Replace `<api-domain>` with the host behind `PAYMENTS_PUBLIC_BASE_URL`.

| Purpose | URL |
| --- | --- |
| Paddle notification destination | `https://<api-domain>/api/v1/payments/webhooks/paddle` |
| UddoktaPay webhook | `https://<api-domain>/api/v1/payments/webhooks/uddoktapay` |
| UddoktaPay return (GET or POST) | `https://<api-domain>/api/v1/payments/return/uddoktapay` |

Subscribe the Paddle destination to at least:

- `transaction.completed`
- `transaction.payment_failed`
- `transaction.canceled`
- `subscription.created`
- `subscription.activated`
- `subscription.updated`
- `subscription.canceled`

Mapping:

| Paddle event | Subscription | Invoice |
| --- | --- | --- |
| `transaction.completed` | `active`, period extended | `paid` |
| `transaction.payment_failed` | `past_due` + grace | `failed` |
| `transaction.canceled` | unchanged | `failed` |
| `subscription.created/activated/updated` | status/period/ref updated | — |
| `subscription.canceled` | `cancelled` at period end | — |

UddoktaPay sends `redirect_url` and `webhook_url` per checkout, so those do not
have to be configured globally in its dashboard. The server appends its own
invoice id (`billing_invoice_id`) to the return URL.

## Paddle fit for software subscriptions

Paddle Billing is a merchant of record for software/SaaS:

1. Create the `starter`/`growth`/`pro` products and **recurring** prices
   (monthly + yearly, USD) in Paddle.
2. Copy each `pri_...` id into `PADDLE_PRICE_<PLAN>_<INTERVAL>`.
3. Paddle's hosted checkout collects card details and creates the subscription;
   the initial `transaction.completed` pays the invoice and the subscription
   events keep the local row in sync.
4. Paddle handles tax, invoices/receipts and dunning. `past_due` events open the
   local grace window; `subscription.canceled` keeps access until the paid
   period ends.
5. Do not use Paddle for BDT: Bangladesh owners pay through UddoktaPay.

## UddoktaPay renewal model

UddoktaPay is a one-time checkout gateway, not a recurring subscription object.
Each renewal (or plan change) starts a **new** checkout and creates a new
`SubscriptionInvoice`. When the invoice is paid, its interval is added to the
existing paid-through date. There is no provider-side auto-charge, so the owner
renews from the billing screen; the grace window gives them time after expiry.

## Gating behaviour

`getSubscriptionAccess(orgId)` returns `full`, `grace`, `read_only` or
`blocked`:

- **full**: trial/active before period end, or cancelled but still inside the
  paid period.
- **grace**: period ended and inside `graceDays`; full access with a warning.
- **read_only / blocked**: after grace or expired. Staff **mutations** return
  `403 SUBSCRIPTION_EXPIRED`. Reads, auth and every billing endpoint stay open.
- Guests are never gated: storefront ordering keeps working. The owner must
  renew to manage the workspace. This avoids breaking service mid-shift.

Transitions happen lazily on read and on every webhook; no background sweep is
required.

## Local / sandbox testing

### No keys (manual/demo)

1. Leave `UDDOKTAPAY_*` and `PADDLE_*` empty.
2. `pnpm db:seed` creates the demo `growth` subscription and a paid manual
   invoice.
3. `GET /api/v1/admin/billing/subscription` works; `POST .../checkout` returns
   `503 BILLING_PROVIDER_UNAVAILABLE`.
4. Guest checkout has no online payment option at all — staff capture food
   payments through the existing ledger.

### UddoktaPay sandbox

1. Set `UDDOKTAPAY_BASE_URL` to the sandbox origin, `UDDOKTAPAY_API_KEY` to its
   sandbox key and confirm the checkout/verify paths in **Show API Endpoints**.
2. Set `PAYMENTS_PUBLIC_BASE_URL` to a tunnel/staging URL the provider can call.
3. Sign in as an Admin, request a BDT checkout (`currency: "BDT"`).
4. Complete the sandbox payment. The webhook/return triggers a Verify Payment
   call; only a matching amount pays the invoice.
5. Replay the callback: the second delivery is acknowledged as a duplicate.

### Paddle sandbox

1. Use a separate sandbox seller account and sandbox API key.
2. Create recurring prices and set `PADDLE_PRICE_*`; set
   `PADDLE_ENVIRONMENT=sandbox`.
3. Create a notification destination for the webhook URL and copy its signing
   secret into `PADDLE_WEBHOOK_SECRET`.
4. Request a USD checkout, complete it with Paddle's test card
   `4242 4242 4242 4242`, any future expiry, any CVC.
5. Confirm `transaction.completed` pays the invoice and extends the period;
   then test `subscription.canceled` and `transaction.payment_failed`.

## Security model

- **Paddle signature.** `Paddle-Signature` is `ts=<unix>;h1=<hex>`, an
  HMAC-SHA256 of `${ts}:${rawBody}` with `PADDLE_WEBHOOK_SECRET`. Missing,
  tampered or expired signatures return `400` and change nothing.
- **UddoktaPay verify call.** Callbacks are unsigned and only a trigger. The
  server always calls Verify Payment; anything other than a completed status
  with matching amount/currency leaves the invoice pending.
- **Amount/currency/plan/org match.** A paid event must match the invoice's
  amount, currency, plan key, interval and organization. Mismatches are logged
  with masked ids and recorded as `rejected_mismatch` without state changes.
- **Idempotency.** `SubscriptionEvent(provider, eventId)` is unique; invoice
  status checks make replays harmless.
- **No client trust.** The checkout response is always `pending`; redirect
  query parameters never pay an invoice.
- **No manual backdoor.** There is no super-admin activate/extend endpoint.

## Known unverified items

Confirm in the provider dashboards before launch:

- UddoktaPay Verify Payment path and response field names (installations
  differ; parsing is defensive).
- UddoktaPay sandbox host and test wallets.
- Paddle tax category for software subscriptions, and seller eligibility.
- Paddle cancellation event names (`canceled` vs `cancelled` are both handled).
- Paddle price ids for every plan/interval you offer in USD.
