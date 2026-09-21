# `/api/menu/items` — API Reference

Base path: `/api/menu/items`
Folder: `app/api/menu/items/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/menu/items` — List menu items

- **Purpose:** Paginated menu items with rich filters: by `menuId`, `categoryId`, `branchId` (joined through `menu.branchId`), `visibility`, `isFeatured`, `isPopular`. Optionally hide sold-out items. Each row includes `prices`, `allergens`, `availability`, `modifierGroups`, and `category` info.
- **Source file:** `app/api/menu/items/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `cursor` *(string, optional)*
  - `limit` *(integer, default 20, max 100)*
  - `menuId` *(string, optional)*
  - `categoryId` *(string, optional)*
  - `branchId` *(string, optional)*
  - `visibility` *(string, optional)*
  - `isFeatured` *(boolean, optional; coerced)*
  - `isPopular` *(boolean, optional; coerced)*
  - `includeSoldOut` *(boolean, default `true`)*
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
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
          "prices": [{ "channel": "dine_in|...", "amount": 0, "currency": "USD" }],
          "allergens": [{ "severity": "contains|may_contain|trace", "allergen": { "id": "string", "name": "string" } }],
          "availability": [{ "...": "..." }],
          "modifierGroups": [{ "modifierGroup": { "id": "string", "name": "string", "options": [{ "...": "..." }] } }],
          "category": { "id": "string", "name": "string", "slug": "string" }
        }
      ],
      "nextCursor": "string|null"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query

### `POST /api/menu/items` — Create a menu item

- **Purpose:** Adds a new item to a menu with a default `dine_in` price row equal to `basePrice` (in minor currency units, integer). `taxCategory` defaults to `"standard"`, `prepMinutes` to `15`, `station` to `"kitchen"`. Returns 409 on duplicate SKU within menu.
- **Source file:** `app/api/menu/items/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "menuId": "string (required)",
    "categoryId": "string (required)",
    "sku": "string (1..80, required)",
    "name": "string (1..200, required)",
    "description": "string (max 2000, optional)",
    "imageUrl": "string (url, optional)",
    "basePrice": "integer minor units (>= 0, required)",
    "taxCategory": "string (max 40, default standard)",
    "prepMinutes": "integer (0..180, default 15)",
    "station": "kitchen | bar | grill | dessert | cold (default kitchen)",
    "isFeatured": "boolean (default false)",
    "isPopular": "boolean (default false)",
    "position": "integer (>=0, default 0)",
    "visibility": "visible | hidden | scheduled (default visible)"
  }
  ```
- **Response — 201:** menu item with the new `prices` row.
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `409 CONFLICT` — SKU already exists in this menu
