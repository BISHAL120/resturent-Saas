# `/api/menu/modifier-groups` — API Reference

Base path: `/api/menu/modifier-groups`
Folder: `app/api/menu/modifier-groups/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `POST /api/menu/modifier-groups` — Create a modifier group

- **Purpose:** Creates a named group of options ("Cooking preference", "Size", "Add-ons") with nested options in a single transaction. Use the resulting group ID when attaching to a menu item via [`/api/menu/items/:itemId/modifier-groups`](../items/[itemId]/modifier-groups/api-docs.md).
- **Source file:** `app/api/menu/modifier-groups/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "name": "string (1..120)",
    "description": "string (max 500, optional)",
    "minSelect": "integer (>= 0, default 0)",
    "maxSelect": "integer (>= 1, default 1)",
    "isRequired": "boolean (default false)",
    "repeatBehavior": "none | per_item (default none)",
    "options": [
      {
        "name": "string (1..120)",
        "priceDelta": "integer (minor units, default 0)",
        "isDefault": "boolean (default false)",
        "isAvailable": "boolean (default true)"
      }
    ]
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "name": "string",
      "description": "string|null",
      "minSelect": 0,
      "maxSelect": 1,
      "isRequired": false,
      "repeatBehavior": "none",
      "options": [
        {
          "id": "string",
          "name": "string",
          "priceDelta": 0,
          "isDefault": false,
          "isAvailable": true
        }
      ]
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — `options` empty or invalid

### `GET /api/menu/modifier-groups` — List modifier groups

- **Purpose:** Returns all modifier groups with their nested options, alphabetically.
- **Source file:** `app/api/menu/modifier-groups/route.ts`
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
        "name": "string",
        "description": "string|null",
        "minSelect": 0,
        "maxSelect": 1,
        "isRequired": false,
        "repeatBehavior": "none",
        "options": [{ "...": "ModifierOptionDTO" }]
      }
    ]
  }
  ```
- **Errors:** _none beyond standard `withApi` errors_
