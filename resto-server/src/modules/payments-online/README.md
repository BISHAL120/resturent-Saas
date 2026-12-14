# Online payments

Provider checkout, webhook verification and the verified-paid transition live
here, separate from the manual cash/card/wallet ledger in `../payments`.

## Trust rules

1. An order is marked `paid` only from
   - a Paddle webhook whose `Paddle-Signature` HMAC verified against the raw
     body, or
   - an UddoktaPay Verify Payment API success, with the amount matching the
     attempt.
2. UddoktaPay has no webhook signature, so a callback/redirect only triggers a
   server-side verify call. A missing verify endpoint, network error, unknown
   status or amount mismatch leaves the attempt `pending_review`.
3. Redirects and unsigned payloads never change money.
4. Paid is terminal; later failed/cancelled events are ignored.
5. The verified payment is written to the existing `Payment` ledger with
   `method = online` and `reference = online:<attemptId>`, which makes replay
   safe. Order `paymentStatus` is recomputed by the shared payment rules.

## Routing

| Currency | Provider |
| --- | --- |
| BDT | UddoktaPay |
| USD and other supported | Paddle |
| No provider keys | `onlineEnabled: false`; manual ledger still works |

## Add a provider in one file

1. Create `providers/<name>.ts` exporting a `PaymentProvider`:

   ```ts
   export const acmeProvider: PaymentProvider = {
     id: "acme",
     isConfigured: (config) => config.acme.apiKey !== "",
     supportsCurrency: (currency) => currency === "USD",
     createCheckout: async (input, config) => {
       // POST to Acme, return { providerRef, checkoutUrl }
     },
     verifyWebhook: async (headers, rawBody, config) => {
       // Verify signature/normalise payload into NormalizedWebhook
     },
     fetchStatus: async (attempt, config) => {
       // Optional: return { outcome, amountMinor, currency, metadata }
     },
     refund: async (attempt, amountMinor, reason, config) => {
       // Optional
     },
   };
   ```

2. Add the provider id to `PaymentProviderId` in `types.ts`.
3. Register it in `providers` in `registry.ts` and route it in
   `providerForCurrency`.
4. Add any credentials to `src/config/env.ts` and `.env.example`.
5. If the provider needs a raw-body webhook route, add a contract in
   `contracts.ts`, a handler in `controller.ts`, and mount the path with
   `express.raw` before `jsonBody` in `src/app.ts`.

Provider HTTP calls use the injectable `config.fetch` and
`AbortSignal.timeout(10_000)`. Never log API keys, signatures or raw secrets.

## Routes

- `GET /api/v1/storefront/payment-options`
- `POST /api/v1/storefront/orders/:reference/payments/online`
- `GET /api/v1/storefront/orders/:reference/payments/online/:attemptId`
- `POST /api/v1/payments/webhooks/paddle`
- `POST /api/v1/payments/webhooks/uddoktapay`
- `GET|POST /api/v1/payments/return/uddoktapay`
