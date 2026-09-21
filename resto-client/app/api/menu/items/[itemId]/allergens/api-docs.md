# `/api/menu/items/:itemId/allergens` — API Reference

Base path: `/api/menu/items/:itemId/allergens`
Folder: `app/api/menu/items/[itemId]/allergens/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `POST /api/menu/items/:itemId/allergens` — Attach an allergen

- **Purpose:** Links an existing allergen (from [`/api/menu/allergens`](../../allergens/api-docs.md)) to a menu item with a severity tag. Returns 409 if the same `(item, allergen)` link already exists.
- **Source file:** `app/api/menu/items/[itemId]/allergens/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "allergenId": "string (required)",
    "severity": "contains | may_contain | trace (default contains)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "menuItemId": "string",
      "allergenId": "string",
      "severity": "contains|may_contain|trace"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — missing `allergenId` or invalid `severity`
  - `404 NOT_FOUND` — item or allergen not found (raised by FK violation)
  - `409 CONFLICT` — allergen already attached to this item
