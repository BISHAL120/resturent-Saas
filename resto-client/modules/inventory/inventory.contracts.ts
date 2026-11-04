/**
 * Inventory contracts: ingredients, stock movements and recipes.
 */
import { z } from "zod"

const adminAuth = { kind: "roles", roles: ["Admin"] } as const

export const ingredientParams = z
  .object({ ingredientId: z.string().min(1).max(64) })
  .strict()
export const recipeItemParams = z
  .object({ itemId: z.string().min(1).max(64) })
  .strict()

export const createIngredientBody = z
  .object({
    name: z.string().trim().min(1).max(100),
    sku: z.string().trim().min(1).max(40),
    unit: z.string().trim().min(1).max(20),
    category: z.string().trim().max(40).optional(),
    reorderLevel: z.number().int().min(0).max(1_000_000),
    quantity: z.number().int().min(0).max(1_000_000).optional(),
    costPerUnitMinor: z.number().int().min(0).max(10_000_000).optional(),
  })
  .strict()

export const updateIngredientBody = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    unit: z.string().trim().min(1).max(20).optional(),
    category: z.string().trim().max(40).nullable().optional(),
    reorderLevel: z.number().int().min(0).max(1_000_000).optional(),
    costPerUnitMinor: z.number().int().min(0).max(10_000_000).optional(),
    active: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  })

export const movementBody = z
  .object({
    type: z.enum(["receipt", "waste", "adjustment", "returned"]),
    delta: z
      .number()
      .int()
      .min(-1_000_000)
      .max(1_000_000)
      .refine((value) => value !== 0, "Delta cannot be zero."),
    reason: z.string().trim().max(200).optional(),
  })
  .strict()

export const movementsQuery = z
  .object({
    ingredientId: z.string().min(1).max(64).optional(),
    type: z.enum(["receipt", "usage", "waste", "adjustment", "returned"]).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    cursor: z.string().min(1).optional(),
  })
  .strict()

export const recipeBody = z
  .object({
    lines: z
      .array(
        z
          .object({
            ingredientId: z.string().min(1).max(64),
            quantity: z.number().int().min(1).max(100_000),
          })
          .strict(),
      )
      .max(100),
  })
  .strict()

const errors = ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const

export const listIngredientsContract = {
  method: "GET" as const,
  path: "/api/v1/admin/inventory/ingredients",
  summary: "List ingredients with stock levels and low-stock flags.",
  auth: adminAuth,
  errors,
}

export const createIngredientContract = {
  method: "POST" as const,
  path: "/api/v1/admin/inventory/ingredients",
  summary: "Create an ingredient.",
  auth: adminAuth,
  body: createIngredientBody,
  successStatus: 201,
  errors: [...errors, "VALIDATION_ERROR", "DUPLICATE"] as const,
}

export const updateIngredientContract = {
  method: "PATCH" as const,
  path: "/api/v1/admin/inventory/ingredients/[ingredientId]",
  summary: "Update ingredient details, reorder level or active flag.",
  auth: adminAuth,
  params: ingredientParams,
  body: updateIngredientBody,
  errors: [...errors, "VALIDATION_ERROR", "NOT_FOUND"] as const,
}

export const createMovementContract = {
  method: "POST" as const,
  path: "/api/v1/admin/inventory/ingredients/[ingredientId]/movements",
  summary: "Record a stock movement (receipt, waste, adjustment, return).",
  auth: adminAuth,
  params: ingredientParams,
  body: movementBody,
  successStatus: 201,
  errors: [...errors, "VALIDATION_ERROR", "NOT_FOUND"] as const,
}

export const listMovementsContract = {
  method: "GET" as const,
  path: "/api/v1/admin/inventory/movements",
  summary: "List stock movements, newest first.",
  auth: adminAuth,
  query: movementsQuery,
  errors,
}

export const lowStockContract = {
  method: "GET" as const,
  path: "/api/v1/admin/inventory/low-stock",
  summary: "Ingredients at or below their reorder level.",
  auth: adminAuth,
  errors,
}

export const getRecipeContract = {
  method: "GET" as const,
  path: "/api/v1/admin/menu/items/[itemId]/recipe",
  summary: "Read a menu item's recipe lines.",
  auth: adminAuth,
  params: recipeItemParams,
  errors: [...errors, "NOT_FOUND"] as const,
}

export const setRecipeContract = {
  method: "PUT" as const,
  path: "/api/v1/admin/menu/items/[itemId]/recipe",
  summary: "Replace a menu item's recipe (empty lines clears it).",
  auth: adminAuth,
  params: recipeItemParams,
  body: recipeBody,
  errors: [...errors, "VALIDATION_ERROR", "NOT_FOUND"] as const,
}

export const contracts = [
  listIngredientsContract,
  createIngredientContract,
  updateIngredientContract,
  createMovementContract,
  listMovementsContract,
  lowStockContract,
  getRecipeContract,
  setRecipeContract,
] as const
