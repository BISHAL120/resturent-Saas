# Delivery

Delivery is an order channel (`OrderChannel.delivery`) alongside dine-in and
takeaway. It is opt-in per branch, priced server-side, and tracked with a
separate fulfilment state so the kitchen workflow is unchanged.

## Branch configuration

| Field | Type | Default | Meaning |
| --- | --- | --- | --- |
| `deliveryEnabled` | boolean | `false` | Turns the guest Delivery option on. Checkout rejects delivery when false. |
| `deliveryFeeMinor` | int | `0` | Flat fee in integer minor units. |
| `deliveryFreeAboveMinor` | int? | `null` | Food subtotal at which the fee becomes free (inclusive). `null` never waives. |
| `deliveryMinOrderMinor` | int | `0` | Minimum food subtotal accepted at checkout. |
| `deliveryEtaMinutes` | int? | `null` | Guest-facing ETA shown at checkout and on tracking. |

Admins/managers can edit these through `PATCH /api/v1/admin/branches/:branchId`
and read them from `GET /api/v1/storefront/branch`. The demo seed enables
delivery on its main branch (`fee 300`, free above `3000`, minimum `1000`,
ETA `30`) and includes an out-for-delivery sample order.

## Pricing

The delivery fee is computed only from the **food subtotal**:

```text
fee = deliveryEnabled ? (freeAbove !== null && subtotal >= freeAbove ? 0 : deliveryFeeMinor) : 0
total = max(0, subtotal + tax + serviceCharge + tip + deliveryFee - discount)
```

Tax and service charge keep their existing base (`subtotal` lines), so the
delivery fee is **not taxed and not service-charged**. The fee is snapshotted
on the order at creation (`Order.deliveryFeeMinor`) and returned by quote,
order and tracking responses.

Checkout rules enforced server-side:

- `channel=delivery` requires `deliveryEnabled` on the branch.
- The guest cannot send a fee: the request body is strict and has no fee field.
- A phone number is required for the courier.
- `deliveryAddress` is validated with zod: required `line1`, `area`, `city`;
  optional `line2`, `postcode`, `landmark`.
- The food subtotal must meet `deliveryMinOrderMinor`.
- `tableId` is rejected for delivery orders.

## API

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/v1/storefront/quote` | guest | Price a cart; accepts `channel` and breaks out `deliveryFeeMinor` + minimum/ETA fields. |
| POST | `/api/v1/storefront/orders` | guest | Place a delivery order (address, instructions, phone). |
| GET | `/api/v1/storefront/orders/:reference` | guest + `x-order-token` | Tracking; includes delivery state, address, ETA and delivery timeline steps. |
| POST | `/api/v1/staff/orders/:orderId/delivery/assign` | Admin, Manager, Waiter | Assign or reassign a courier (`assigneeName`). |
| POST | `/api/v1/staff/orders/:orderId/delivery/out-for-delivery` | Admin, Manager, Waiter | Dispatch a ready, assigned order. |
| POST | `/api/v1/staff/orders/:orderId/delivery/delivered` | Admin, Manager, Waiter | Mark an out-for-delivery order delivered and complete it. |

Every query is scoped by `organizationId` from the authenticated tenant, never
from the request body; another tenant's order id returns `NOT_FOUND`.

## Status mapping

`OrderStatus` stays the kitchen lifecycle. `DeliveryStatus` tracks fulfilment:

| Transition | Order.status | Order.deliveryStatus | Timestamp |
| --- | --- | --- | --- |
| Order placed | `submitted` | `pending` | `placedAt` |
| Courier assigned | unchanged | `assigned` | `deliveryAssignedAt` |
| Kitchen ready | `ready` | unchanged (`assigned`) | `readyAt` |
| Leaves restaurant | `ready` (unchanged) | `out_for_delivery` | `deliveryOutForDeliveryAt` |
| Delivered | `completed` | `delivered` | `deliveryDeliveredAt`, `completedAt` |

Guards:

- A courier can only be assigned before the order is completed/cancelled.
- Out-for-delivery requires `status = ready` **and** `deliveryStatus = assigned`.
- Delivered requires `deliveryStatus = out_for_delivery`.
- Dine-in/takeaway item and order transitions and the KDS are untouched; a
  delivery order can be cancelled with the existing cancel endpoints until it
  is completed.

Delivering completes the order and recomputes customer stats/loyalty exactly
once, like other completion paths.

## Realtime and notifications

- `order.status_changed` payloads now include `deliveryStatus` and
  `deliveryAssigneeName`.
- `delivery.updated` is published on assign, dispatch and delivery.
- In-app staff notifications gain `out_for_delivery` and `delivered` titles.
- Guest email/SMS status messages use the existing `order_status` template with
  the labels “out for delivery” and “delivered”.

## Tests

- `resto-server/tests/unit/orders.delivery.test.ts`: fee math (flat, free-above
  boundary, disabled), minimum, address validation, transition guards.
- `resto-server/tests/http/delivery.test.ts`: quote totals, minimum rejection,
  disabled branch, address/phone/fee-tampering validation, full
  assign → ready → out → delivered flow, RBAC and tenant isolation.
- `resto-client/tests/unit/delivery.test.ts`: address completeness/payload and
  delivery status labels.
