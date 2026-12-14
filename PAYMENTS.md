# Online payments

The storefront can hand an unpaid order to a hosted payment provider and mark
it paid only after the provider's callback is cryptographically verified (or,
for UddoktaPay, re-verified through its API). The existing cash / card / wallet
ledger is unchanged and still works with no provider keys configured.

The server implementation lives in
[`resto-server/src/modules/payments-online/`](./resto-server/src/modules/payments-online/README.md).
The client integration lives in `resto-client/components/storefront/live/`
(`checkout-view.tsx`, `order-track.tsx`, `online-payment.tsx`, `queries.ts`,
`storage.ts`) with pure helpers in `resto-client/lib/payments.ts`.

## Architecture

```text
 Guest browser                    Express API                        Provider
 ─────────────                    ───────────                        ────────
 1. GET  /api/v1/storefront/payment-options
         ─────────────────────────▶ { onlineEnabled, provider, currency }
         ◀─────────────────────────

 2. POST /api/v1/storefront/orders/:reference/payments/online
         header: x-order-token
         ─────────────────────────▶ create/reuse PaymentAttempt
         ◀───────────────────────── { attemptId, provider, checkoutUrl, status }

 3. browser redirect to checkoutUrl ───────────────────────────────▶ hosted checkout
                                                                    (bKash/Nagad/
                                                                     Rocket or card)

 4a. return redirect (UddoktaPay)   ◀──────────────────────────────  GET|POST
     /api/v1/payments/return/uddoktapay?attempt_id=…                 provider return
         server verify call ───────▶ provider Verify Payment API
         302 → /tenant/{slug}/orders/{reference}?payment=paid|pending|failed

 4b. webhook (Paddle / UddoktaPay)  ◀──────────────────────────────  POST
     /api/v1/payments/webhooks/{paddle|uddoktapay}
         Paddle: verify Paddle-Signature HMAC over the raw body
         UddoktaPay: trigger a server-side verify call (no signature)
         amount + currency must match the attempt
         → PaymentAttempt paid + Payment ledger row (method = online)

 5. GET  /api/v1/storefront/orders/:reference/payments/online/:attemptId
         header: x-order-token
         poll every 3s for up to ~2 minutes after returning
         ◀───────────────────────── { status: pending|paid|failed|cancelled|pending_review }
```

The client never shows "paid" from the `?payment=paid` redirect alone. It
reads the attempt status endpoint and/or the order's `paymentStatus`.

## Provider routing

| Currency | Provider | Notes |
| --- | --- | --- |
| `BDT` | UddoktaPay | Bangladesh: bKash, Nagad, Rocket. |
| `USD` and other supported currencies | Paddle | Hosted card checkout. |
| No provider keys | none | `onlineEnabled: false`; manual ledger still works. |

Routing is based on the order/branch currency, not on the guest's location.

## Client endpoints

| Method | Path | Auth | Response data |
| --- | --- | --- | --- |
| `GET` | `/api/v1/storefront/payment-options` | guest tenant | `{ onlineEnabled, provider, currency }` |
| `POST` | `/api/v1/storefront/orders/:reference/payments/online` | `x-order-token` | `{ attemptId, provider, checkoutUrl, status, amountMinor, currency, paidAt }` |
| `GET` | `/api/v1/storefront/orders/:reference/payments/online/:attemptId` | `x-order-token` | same attempt view |

The order token is the `trackingToken` returned when the order is placed; the
client keeps it in `localStorage` through `storage.ts`.

## Environment variables

### Server (`resto-server/.env`)

Copy `resto-server/.env.example` and fill only the provider you need. Empty
values disable that provider; `GET payment-options` then reports
`onlineEnabled: false`.

| Variable | Required | Default | Where to get it |
| --- | --- | --- | --- |
| `PAYMENTS_PUBLIC_BASE_URL` | yes for online | empty | Public origin of the API (e.g. `https://api.example.com`). Used to build webhook and return URLs and the post-payment storefront redirect. Must be reachable by the provider. |
| `UDDOKTAPAY_BASE_URL` | BDT only | empty | Your own UddoktaPay installation origin (or sandbox host), e.g. `https://pay.example.com`. |
| `UDDOKTAPAY_API_KEY` | BDT only | empty | UddoktaPay brand API key with `payment:checkout` and `payment:verify` abilities. |
| `UDDOKTAPAY_CHECKOUT_PATH` | no | `/api/checkout-v2` | Dashboard → Show API Endpoints. Some older installs use `/api/checkout`. |
| `UDDOKTAPAY_VERIFY_PATH` | no | `/api/verify-payment` | Dashboard → Show API Endpoints. |
| `PADDLE_API_KEY` | non-BDT only | empty | Paddle → Developer Tools → Authentication. |
| `PADDLE_WEBHOOK_SECRET` | non-BDT only | empty | Paddle → Notification destinations → signing secret. |
| `PADDLE_ENVIRONMENT` | no | `sandbox` | `sandbox` or `live`. Selects `sandbox-api.paddle.com` / `api.paddle.com`. |
| `PADDLE_TAX_CATEGORY` | no | `standard` | Paddle tax category code for the product. Confirm the right food/restaurant category in Paddle. |
| `PADDLE_WEBHOOK_TOLERANCE_SECONDS` | no | `300` | Replay window for `Paddle-Signature`. |

### Client (`resto-client/.env`)

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` | no | empty | Only for a future Paddle.js inline checkout. The current flow redirects to the provider's hosted `checkoutUrl`, so leave empty. |
| `NEXT_PUBLIC_PADDLE_ENVIRONMENT` | no | `sandbox` | `sandbox` or `production`; only used with Paddle.js. |

No provider secret belongs in the client. These two public values are inert in
the current redirect flow.

## Webhook and return URLs to register

Replace `<api-domain>` with the host behind `PAYMENTS_PUBLIC_BASE_URL`.

| Purpose | URL |
| --- | --- |
| Paddle notification destination | `https://<api-domain>/api/v1/payments/webhooks/paddle` |
| UddoktaPay webhook | `https://<api-domain>/api/v1/payments/webhooks/uddoktapay` |
| UddoktaPay return (GET or POST) | `https://<api-domain>/api/v1/payments/return/uddoktapay?attempt_id=<attemptId>` |
| Guest-facing return after verification | `https://<storefront-domain>/tenant/<slug>/orders/<reference>?payment=paid\|pending\|failed` |

The UddoktaPay checkout request sends `redirect_url` and `webhook_url`
per payment, so those URLs do not have to be configured globally in the
UddoktaPay dashboard. The server appends the `attempt_id` to the return URL and
builds the guest-facing redirect automatically.

Paddle requires the notification destination to be created in the dashboard.
Subscribe it to at least:

- `transaction.completed`
- `transaction.payment_failed`
- `transaction.canceled`

## UddoktaPay setup

1. Use your own UddoktaPay installation (UddoktaPay is self-hosted). Set
   `UDDOKTAPAY_BASE_URL` to its public origin.
2. Create a brand API key with the `payment:checkout` and `payment:verify`
   abilities. Set `UDDOKTAPAY_API_KEY`.
3. Open the UddoktaPay dashboard → **Show API Endpoints** and copy the exact
   checkout and verify paths into `UDDOKTAPAY_CHECKOUT_PATH` and
   `UDDOKTAPAY_VERIFY_PATH`. The defaults are `/api/checkout-v2` and
   `/api/verify-payment`, but installations differ.
4. For sandbox testing, point `UDDOKTAPAY_BASE_URL` at the sandbox host shown in
   your dashboard (commonly `https://sandbox.uddoktapay.com`) and use its
   sandbox API key.
5. Set `PAYMENTS_PUBLIC_BASE_URL` to the public API origin so callbacks and the
   return redirect can reach the server.
6. Use a BDT branch/order for testing. UddoktaPay has no webhook signature, so
   every callback triggers a server-side Verify Payment call before money moves.

## Paddle setup

1. Create a **separate Paddle sandbox account** (`sandbox.paddle.com`) so test
   transactions never mix with live data.
2. Developer Tools → Authentication → create an API key with:
   - `transaction.write` (create checkout transactions)
   - `transaction.read` (read transaction state)
   - `adjustment.write` (refunds / adjustments)
3. Create a notification destination pointing at
   `https://<api-domain>/api/v1/payments/webhooks/paddle` and copy its signing
   secret into `PADDLE_WEBHOOK_SECRET`. Subscribe to the transaction events
   listed above.
4. Set `PADDLE_ENVIRONMENT=sandbox` while testing and `live` in production.
   The API base URL is selected automatically.
5. Complete any default payment link / domain approval Paddle requires for the
   sandbox account, and confirm the seller account is eligible to sell in the
   target currency. Configure the default payment link / checkout success URL
   to return guests to
   `https://<storefront-domain>/tenant/<slug>/orders/<reference>`; the server
   does not pass a return URL to Paddle, and the webhook remains the source of
   truth.
6. Set `PADDLE_TAX_CATEGORY` to the correct tax category code for food sales.
7. Test with Paddle's test card: `4242 4242 4242 4242`, any future expiry date,
   any CVC.

## Local testing

### Without keys (manual path)

1. Leave all `PAYMENTS_*`, `UDDOKTAPAY_*` and `PADDLE_*` values empty.
2. Start the server and client as described in the root README.
3. `GET /api/v1/storefront/payment-options` returns
   `{ onlineEnabled: false, provider: null, currency }`.
4. Checkout looks exactly as before: no payment selector, order placed as
   unpaid, payment collected manually by staff through the existing ledger
   endpoints.

### With sandbox keys

1. Copy `resto-server/.env.example` to `.env` and fill the provider block you
   are testing.
2. Set `PAYMENTS_PUBLIC_BASE_URL` to a URL the provider can reach. Sandbox
   providers cannot call `localhost`; expose the API through a tunnel
   (ngrok, cloudflared, etc.) or a staging host.
3. Start the API (`pnpm dev`) and client (`pnpm dev`).
4. Place an order in the currency that routes to your provider:
   - BDT branch → UddoktaPay
   - USD branch → Paddle
5. On checkout choose **Pay online**, then **Place order & pay**. The browser
   leaves for the hosted checkout.
6. Complete the sandbox payment.
   - UddoktaPay returns to the order page with `?payment=…`; the page shows
     "Confirming payment…" and polls the attempt every 3 seconds for up to
     2 minutes.
   - Paddle has no client return URL configured by the server. Set the payment
     link / checkout success URL to the storefront order page, or return
     manually: the order query refreshes every 15 seconds and shows the paid
     state once the webhook arrives.
7. Confirm the order becomes `paid`. Payment is written to the ledger as
   `method = online`, `reference = online:<attemptId>`.
8. Paddle test card: `4242 4242 4242 4242`, any future expiry, any CVC.
   UddoktaPay sandbox uses the test credentials/wallets from its own dashboard;
   there is no universal test card across installations.

## Security model

- **Paddle signature.** `Paddle-Signature` is `ts=<unix>;h1=<hex>`, an
  HMAC-SHA256 of `${ts}:${rawBody}` using `PADDLE_WEBHOOK_SECRET`. Timestamps
  outside `PADDLE_WEBHOOK_TOLERANCE_SECONDS` are rejected. Missing/invalid
  signatures never change state.
- **UddoktaPay verify call.** UddoktaPay callbacks are unsigned, so they are
  only a trigger. The server always calls the Verify Payment API and uses its
  answer. Missing verify endpoint, network error, unknown status or amount
  mismatch leaves the attempt `pending_review`.
- **Amount and currency match.** A "paid" outcome must match the attempt's
  `amountMinor` and `currency`; otherwise the attempt goes to `pending_review`.
- **Identity binding.** Provider metadata must agree with the attempt's order,
  attempt id and organization id where present.
- **Idempotency.** `PaymentEvent(provider, eventId)` and the ledger reference
  `online:<attemptId>` are unique. Replayed callbacks are acknowledged without
  double-crediting.
- **Paid is terminal.** Later failed/cancelled events cannot regress a paid
  attempt or order.
- **Client trust boundary.** The client shows success only from the attempt
  status endpoint or the order's `paymentStatus`; URL parameters are hints.
  Provider API keys never reach the browser.

## How to add a new provider

The server side is roughly one file plus registry wiring:

1. Create `resto-server/src/modules/payments-online/providers/<name>.ts`
   exporting a `PaymentProvider` (`isConfigured`, `supportsCurrency`,
   `createCheckout`, `verifyWebhook`, optional `fetchStatus` / `refund`).
2. Add the id to `PaymentProviderId` in `types.ts`.
3. Register it in `providers` and route it in `providerForCurrency` in
   `registry.ts`.
4. Add credentials to `src/config/env.ts` and `.env.example`.
5. If it needs a raw-body webhook route, add a contract, controller handler and
   mount it with `express.raw` before the JSON body parser in `src/app.ts`.
6. Add a display label in `resto-client/lib/payments.ts`
   (`providerOptionLabel`, `providerPayLabel`, `providerHint`).

## Known unverified items

These depend on the provider's dashboard version/account and must be confirmed
before going live:

- **UddoktaPay Verify Payment endpoint and payload.** The path and response
  shape are not part of public docs; the server parses defensively and accepts
  several status/invoice field names. Confirm `payment_status`, `invoice_id`
  and `amount` in your installation.
- **UddoktaPay checkout path.** `/api/checkout-v2` is the default, but some
  installations expose `/api/checkout`. Confirm with **Show API Endpoints**.
- **UddoktaPay sandbox host.** Use the host shown in your sandbox dashboard;
  the commonly referenced host may differ per account.
- **Paddle BDT and seller eligibility.** BDT is routed to UddoktaPay; Paddle
  support for BDT payouts and Bangladesh seller eligibility is not assumed.
  Confirm with Paddle before offering BDT through Paddle.
- **Paddle tax category.** The default `standard` is a placeholder; verify the
  correct tax category code for restaurant/food sales.
- **Paddle default payment link / domain approval.** Sandbox and live accounts
  may require an approved default payment link or domain.
- **Paddle cancellation event names.** The server handles both
  `transaction.canceled` and `transaction.cancelled`; confirm which your
  account sends.
- **UddoktaPay callback delivery.** Webhooks may be delayed or missing; the
  return redirect and client status polling remain part of the flow.
