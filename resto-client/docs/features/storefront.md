# Storefront (guest API)

## Purpose

The guest-facing BFF: menu, quote, order placement, tracking and service calls.
It composes catalog, floor, orders and service modules.

## Security model

- The tenant comes from the host; there is no guest account or session.
- Order creation requires `Idempotency-Key`; the key, body hash and response are
  stored in the same transaction as the order, so a concurrent retry cannot
  create a second order.
- Creation returns a **24-byte tracking token** (48 hex chars). Only its
  SHA-256 is stored on the order; the token is shown once.
- Tracking and guest service calls require `x-order-token`. A wrong or missing
  token returns `404` (never `403`) to avoid order enumeration.
- Prices are always recomputed server-side from the catalog and branch rates.

## Flows

### Order at a table (QR)

    GET  /menu                      -> active categories, available items
    POST /quote {tableId, items}    -> priced totals (no write)
    POST /orders {tableId, items}   -> opens/reuses the table session, creates order,
                                       returns { order, trackingToken }
    GET  /orders/{ref} + token      -> status + timeline + table label
    POST /orders/{ref}/service-requests + token -> guest call

### Takeaway

Same endpoints without `tableId`: the default branch is used, the order is
created with channel `takeaway` and no table session.

## Rules

1. `tableId` must belong to the tenant; an open session is reused, a free table is
   seated automatically (guest count 1) and a busy table returns `409`.
2. Unavailable/sold-out items return `409 STATE_CONFLICT` at quote and order time.
3. Orders start `submitted`/`unpaid`; staff accept, prepare, serve and capture
   payment as usual.
4. The tracking timeline is derived from order timestamps (placed, accepted,
   ready, served, completed).
5. Guest orders persist `guestName`/`guestPhone` only when supplied.

## Guest UI

The tenant root (`/`) is now a real storefront backed by this API:

| Route | Purpose |
|---|---|
| `/` | menu from `GET /menu` (name + currency included), offer strip, add-to-cart |
| `/cart` | quantities, offer code, live server quote |
| `/checkout?table=<id>` | contact details + place order; QR table context is remembered in sessionStorage |
| `/orders` | orders saved on this device |
| `/orders/[reference]` | timeline, items and call-waiter buttons |

- The workspace brand colour (validated hex) is applied as `--primary` with a
  contrast-chosen foreground, so storefront buttons match tenant branding.
- Cart lives in `localStorage` (`rmp-guest-cart-v1`), so refresh keeps it.
- The tracking token is stored per order on the device (`rmp-guest-orders-v1`) and sent as
  `x-order-token`; it is never placed in the URL.
- Checkout reuses one idempotency key for retries of the same submission.

## Endpoints

`GET /menu`, `POST /quote`, `POST /orders`,
`GET /orders/[reference]`, `POST /orders/[reference]/service-requests`.

See [storefront API](../api/storefront.md).