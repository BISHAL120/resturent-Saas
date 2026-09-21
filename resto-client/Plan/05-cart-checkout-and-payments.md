# 05 — Cart, Checkout, and Payments

## Target

Turn menu selections into correctly priced, deduplicated orders through a short checkout that supports anonymous guests and branch-configured payment methods.

## Requirements

### Cart

- One active cart per visitor, branch, ordering mode, and compatible table session.
- Add, edit, duplicate, remove, and change quantity for configured items.
- Optional special instruction per item/order with length, safety notice, and staff visibility rules.
- Persist cart across refresh; synchronize after sign-in where merge is safe.
- Display subtotal, discounts, tax, service charge, tip, delivery fee if applicable, rounding, and total.
- Explain why an item, offer, or price changed.
- Prevent cross-branch and incompatible dine-in/pickup combinations.

## Checkout by mode

### Dine-in

- Verified table context, guest count optional/required by branch.
- Contact details optional unless required for digital receipt/payment.
- Payment: online now, pay at counter, pay at table, or add to open table tab according to policy.

### Pickup (later stage)

- Customer name/contact, pickup window, instructions, readiness notification.

### Delivery (future)

- Address/serviceability, delivery quote/window, contact, handoff instructions.

## Server pricing pipeline

1. Resolve organization, branch, channel, table/session, currency, and time.
2. Validate each item, modifier, quantity, availability, and ordering mode.
3. Load authoritative prices and tax/service rules.
4. Validate offer eligibility and redemption limits.
5. Calculate subtotal, discounts, charges, tax, tip, rounding, and total using decimal/minor-unit arithmetic.
6. Return priced checkout version with expiry/hash.
7. On submit, validate version or reprice before atomically creating the order.

## Payment requirements

- Payment provider abstraction with cash/manual and online methods.
- Payment intents are created server-side; secrets never enter the client bundle.
- Webhook signatures are verified and events are idempotently processed.
- Separate order state from payment state.
- Support authorized, captured, failed, cancelled, partially refunded, refunded, and disputed where provider allows.
- Receipt stores provider-neutral transaction references and immutable totals.
- Retry payment without duplicating the order.
- Tips and split/partial payments are staged based on local requirements.

## Offer handling

- Apply by stable offer code/ID, not client-calculated amount.
- Return eligibility outcome and human-readable reason.
- Reserve limited redemptions only for a bounded checkout window.
- Release reservation on expiry/failure.
- Record discount allocation per order line for reporting/refunds.

## Routes/screens

- `/cart`
- `/checkout`
- `/checkout/payment`
- `/checkout/success/[public-order-reference]`
- `/receipt/[secure-token]`
- Admin: payment method and tax/service settings under `/admin/settings/payments` and `/admin/settings/commerce`.

## Failure and recovery states

- Item/price/availability changed.
- Table session closed or moved.
- Offer expired/limit reached.
- Duplicate submit, network timeout, payment pending, webhook delayed.
- Payment succeeded but client lost connection.
- Order created but kitchen notification temporarily failed.

## Implementation plan

1. Implement persistent branch/mode-scoped cart and server pricing contracts.
2. Build dine-in checkout with verified table context and pay-later/manual payment first.
3. Add atomic order creation, idempotency, repricing, and recovery UI.
4. Integrate online provider through server intents and verified webhooks.
5. Add refunds/reconciliation and test disconnect, retry, duplicate, and stale-price scenarios.

## Acceptance criteria

- Client-modified prices, discounts, tax, table IDs, or totals cannot change the server-created order.
- Repeated submission with the same idempotency key creates one order.
- Payment confirmation can recover after refresh using server state.
- Failed online payment does not produce a paid order or duplicate inventory consumption.
- Receipt totals equal the immutable order/payment ledger.
- Anonymous dine-in checkout works when permitted.
