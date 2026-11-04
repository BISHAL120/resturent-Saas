# Offers and promotions

## Purpose

Workspace-level discount codes that guests apply at quote/checkout, with
server-side validation and redemption tracking.

## Rules

1. Codes are unique per workspace and stored uppercase.
2. `percent` offers take a whole-number percentage (0–100); `fixed` offers take
   minor units. The discount is capped at the order subtotal.
3. An offer is available when: active, inside its `startsAt`/`endsAt` window, and
   below `maxRedemptions` (if set).
4. The minimum-order check uses the cart subtotal.
5. Validation errors return `400 VALIDATION_ERROR` with `details.fields.offerCode`
   — unknown, expired, capped and below-minimum codes are indistinguishable to
   the guest.
6. Redemption writes an `OfferRedemption` row, increments the offer counter and
   sets `Order.discountMinor` / `totalMinor` **inside the order transaction**.
7. Admin CRUD and redemptions are audited.

## Pricing pipeline

    subtotal = Σ line subtotal
    discount = min(subtotal, percent*factor or fixed value)
    tax      = Σ line tax
    service  = subtotal * serviceRate
    total    = max(0, subtotal + tax + service + tip - discount)

## Screen

`/admin/offers` (`components/admin/offers-live.tsx`) lists codes with value,
minimum, redemption counters and window; creates percent/fixed offers, pauses or
activates them, and deletes with confirmation.

## Endpoints

- `GET`/`POST /api/v1/admin/offers`
- `PATCH`/`DELETE /api/v1/admin/offers/[offerId]`
- `GET /api/v1/storefront/offers` (public)
- `offerCode` accepted by `POST /api/v1/storefront/quote` and
  `POST /api/v1/storefront/orders`.

See [admin API](../api/admin.md) and [storefront API](../api/storefront.md).