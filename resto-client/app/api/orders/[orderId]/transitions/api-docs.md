# `/api/orders/:orderId/transitions` — API Reference

Base path: `/api/orders/:orderId/transitions`
Folder: `app/api/orders/[orderId]/transitions/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/orders/:orderId/transitions` — List transitions

- **Purpose:** Returns the ordered history of state transitions for the order (e.g., `null→submitted`, `submitted→accepted`, …), oldest first.
- **Source file:** `app/api/orders/[orderId]/transitions/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "string",
        "orderId": "string",
        "fromStatus": "string|null",
        "toStatus": "string",
        "actorType": "staff|system|customer|visitor",
        "actorId": "string|null",
        "reason": "string|null",
        "metadata": "object|null",
        "createdAt": "ISO8601"
      }
    ]
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — order not found

### `POST /api/orders/:orderId/transitions` — Move to a new state

- **Purpose:** Validates the transition against the [`ORDER_STATES`](../../../../_shared/order-state.ts) state machine (`canTransition`). Rejects illegal moves (e.g., `accepted → ready` skipping `preparing`). On `completed`/`cancelled` sets the corresponding `completedAt`/`cancelledAt` timestamp; for `cancelled` also stores `cancelReason`. Writes a new `OrderTransition` and an audit row inside `$transaction`.
- **Source file:** `app/api/orders/[orderId]/transitions/route.ts`
- **Identity headers:** used for `actorId` priority order: `employee → customer → visitor`
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "toStatus": "draft | submitted | accepted | preparing | ready | served | completed | cancelled | rejected",
    "actorType": "staff | system | customer | visitor (default staff)",
    "reason": "string (max 500, optional)",
    "metadata": { "anyKey": "anyValue" }
  }
  ```
- **Response — 200:** full `OrderDTO` with items+modifiers, after the transition (same shape as `GET /api/orders/:orderId`)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — order not found
  - `500 ERROR` — illegal transition (`{message: "Illegal transition: X → Y"}`)
