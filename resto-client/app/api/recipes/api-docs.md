# `/api/recipes` — API Reference

Base path: `/api/recipes`
Folder: `app/api/recipes/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/recipes` — List recipes

- **Purpose:** Returns recipes (optionally filtered by `menuItemId`), each with their ingredient lines and the related `Ingredient` rows. Powers the recipe list in the kitchen/admin app.
- **Source file:** `app/api/recipes/route.ts`
- **Identity headers:** none required
- **Query parameters:**
  - `menuItemId` *(string, optional)*
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "string",
        "menuItemId": "string",
        "version": 1,
        "yieldPortions": 1,
        "prepLossPct": 0,
        "status": "string",
        "effectiveFrom": "ISO8601|null",
        "effectiveTo": "ISO8601|null",
        "createdAt": "ISO8601",
        "updatedAt": "ISO8601",
        "ingredients": [
          {
            "id": "string",
            "ingredientId": "string",
            "quantity": 0,
            "unit": "string",
            "prepLossPct": 0,
            "ingredient": { "id": "string", "name": "string", "baseUnit": "string" }
          }
        ]
      }
    ]
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid query

### `POST /api/recipes` — Create a recipe

- **Purpose:** Creates a recipe for a menu item with ingredient lines (must contain at least one). Nested ingredient rows are written in a single create. Returns 409 if a recipe already exists for that menu item (in MVP one recipe per menu item).
- **Source file:** `app/api/recipes/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "menuItemId": "string (required)",
    "version": "integer (>= 1, default 1)",
    "yieldPortions": "integer (>= 1, default 1)",
    "prepLossPct": "number (0..100, default 0)",
    "effectiveFrom": "ISO8601 (optional, default now)",
    "status": "string (default active)",
    "ingredients": [
      {
        "ingredientId": "string (required)",
        "quantity": "number (>= 0.0001)",
        "unit": "string (1..20)",
        "prepLossPct": "number (0..100, default 0)"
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
      "menuItemId": "string",
      "version": 1,
      "yieldPortions": 1,
      "prepLossPct": 0,
      "status": "active",
      "effectiveFrom": "ISO8601",
      "ingredients": [{ "...": "RecipeIngredientDTO" }],
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body or empty `ingredients`
  - `404 NOT_FOUND` — menu item not found
  - `409 CONFLICT` — recipe already exists for this menu item
