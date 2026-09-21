# `/api/menu/items/:itemId` — API Reference

Base path: `/api/menu/items/:itemId`
Folder: `app/api/menu/items/[itemId]/`

## Endpoints in this folder: 3

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/menu/items/:itemId` — Get menu item

- **Purpose:** Full menu item detail with `prices`, `allergens` (incl. allergen row), `availability`, `modifierGroups` (incl. options), `category`, and parent `menu` summary. Used in the product detail sheet.
- **Source file:** `app/api/menu/items/[itemId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "menuId": "string",
      "categoryId": "string",
      "sku": "string",
      "name": "string",
      "description": "string|null",
      "imageUrl": "string|null",
      "basePrice": 0,
      "taxCategory": "standard",
      "prepMinutes": 15,
      "station": "kitchen|bar|grill|dessert|cold",
      "isFeatured": false,
      "isPopular": false,
      "isSoldOut": false,
      "position": 0,
      "visibility": "visible|hidden|scheduled",
      "scheduleStart": "ISO8601|null",
      "scheduleEnd": "ISO8601|null",
      "deletedAt": "ISO8601|null",
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601",
      "prices": [{ "...": "PriceDTO" }],
      "allergens": [{ "severity": "contains|may_contain|trace", "allergen": { "id": "string", "name": "string" } }],
      "availability": [{ "...": "AvailabilityDTO" }],
      "modifierGroups": [{ "modifierGroup": { "id": "string", "name": "string", "options": [...] } }],
      "category": { "id": "string", "name": "string", "slug": "string" },
      "menu": { "id": "string", "name": "string", "branchId": "string" }
    }
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — item not found

### `PATCH /api/menu/items/:itemId` — Update a menu item

- **Purpose:** Partial update of any item attribute including `isSoldOut` and `visibility`. To change prices use [`POST /api/menu/items/:itemId/prices`](./prices/api-docs.md).
- **Source file:** `app/api/menu/items/[itemId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "name": "string (1..200)",
    "description": "string|null (max 2000)",
    "imageUrl": "string|null (url)",
    "taxCategory": "string (max 40)",
    "prepMinutes": "integer (0..180)",
    "station": "kitchen | bar | grill | dessert | cold",
    "isFeatured": "boolean",
    "isPopular": "boolean",
    "isSoldOut": "boolean",
    "position": "integer (>=0)",
    "visibility": "visible | hidden | scheduled"
  }
  ```
- **Response — 200:** updated `MenuItemDTO` (same shape as GET)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — item not found

### `DELETE /api/menu/items/:itemId` — Soft-delete a menu item

- **Purpose:** Sets `deletedAt = now()` and `visibility = "hidden"`.
- **Source file:** `app/api/menu/items/[itemId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 204:** no content
- **Errors:**
  - `404 NOT_FOUND` — item not found
