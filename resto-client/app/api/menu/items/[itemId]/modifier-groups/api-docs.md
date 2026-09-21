# `/api/menu/items/:itemId/modifier-groups` — API Reference

Base path: `/api/menu/items/:itemId/modifier-groups`
Folder: `app/api/menu/items/[itemId]/modifier-groups/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `POST /api/menu/items/:itemId/modifier-groups` — Attach a modifier group

- **Purpose:** Links an existing modifier group (from [`/api/menu/modifier-groups`](../../modifier-groups/api-docs.md)) to this menu item with an optional position. Returns 409 if the same `(item, group)` link already exists.
- **Source file:** `app/api/menu/items/[itemId]/modifier-groups/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "modifierGroupId": "string (required)",
    "position": "integer (>=0, default 0)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "menuItemId": "string",
      "modifierGroupId": "string",
      "position": 0
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — missing `modifierGroupId`
  - `409 CONFLICT` — already attached

### `GET /api/menu/items/:itemId/modifier-groups` — List attached modifier groups

- **Purpose:** Returns all modifier groups attached to the item, ordered by `position`. Each includes the group and its options for direct rendering in the option-picker.
- **Source file:** `app/api/menu/items/[itemId]/modifier-groups/route.ts`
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
        "menuItemId": "string",
        "modifierGroupId": "string",
        "position": 0,
        "modifierGroup": {
          "id": "string",
          "name": "string",
          "minSelect": 0,
          "maxSelect": 1,
          "isRequired": false,
          "repeatBehavior": "none",
          "options": [
            { "id": "string", "name": "string", "priceDelta": 0, "isDefault": false, "isAvailable": true }
          ]
        }
      }
    ]
  }
  ```
- **Errors:** _none beyond standard `withApi` errors_
