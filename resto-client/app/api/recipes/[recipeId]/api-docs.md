# `/api/recipes/:recipeId` — API Reference

Base path: `/api/recipes/:recipeId`
Folder: `app/api/recipes/[recipeId]/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../README.md).

### `GET /api/recipes/:recipeId` — Get a recipe

- **Purpose:** Returns the recipe with nested ingredient lines and the related `Ingredient` rows.
- **Source file:** `app/api/recipes/[recipeId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "menuItemId": "string",
      "version": 0,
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
  }
  ```
- **Errors:**
  - `404 NOT_FOUND` — recipe not found

### `PATCH /api/recipes/:recipeId` — Update recipe

- **Purpose:** Update recipe metadata, and (optionally) **fully replace** the ingredient list. The replacement is done inside one `$transaction` (`deleteMany` + `createMany`) so partial states never leak.
- **Source file:** `app/api/recipes/[recipeId]/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request)** — all fields optional:
  ```json
  {
    "yieldPortions": "integer (>= 1)",
    "prepLossPct": "number (0..100)",
    "status": "string",
    "effectiveTo": "ISO8601 | null",
    "ingredients": [
      {
        "ingredientId": "string",
        "quantity": "number (>= 0.0001)",
        "unit": "string (1..20)",
        "prepLossPct": "number (0..100, default 0)"
      }
    ]
  }
  ```
  Supplying `ingredients` replaces **all** existing lines.
- **Response — 200:** updated `RecipeDTO` with the new line set (same shape as GET)
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `404 NOT_FOUND` — recipe not found
