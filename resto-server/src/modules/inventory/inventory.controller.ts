import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  addIngredient,
  addStockMovement,
  editIngredient,
  getIngredients,
  getLowStock,
  getRecipe,
  movementPage,
  setRecipe,
} from "./inventory.service"
import {
  createIngredientBody,
  ingredientParams,
  movementBody,
  movementsQuery,
  recipeBody,
  recipeItemParams,
  updateIngredientBody,
} from "./inventory.contracts"

export const listIngredientsController: Controller = async ({ ctx }) =>
  getIngredients(ctx)

export const createIngredientController: Controller<
  z.infer<typeof createIngredientBody>
> = async ({ ctx, body, requestId }) => addIngredient(ctx, body, requestId)

export const updateIngredientController: Controller<
  z.infer<typeof updateIngredientBody>,
  unknown,
  z.infer<typeof ingredientParams>
> = async ({ ctx, params, body, requestId }) =>
  editIngredient(ctx, params.ingredientId, body, requestId)

export const createMovementController: Controller<
  z.infer<typeof movementBody>,
  unknown,
  z.infer<typeof ingredientParams>
> = async ({ ctx, params, body, requestId }) =>
  addStockMovement(ctx, params.ingredientId, body, requestId)

export const listMovementsController: Controller<
  unknown,
  z.infer<typeof movementsQuery>
> = async ({ ctx, query }) => movementPage(ctx, query)

export const lowStockController: Controller = async ({ ctx }) => getLowStock(ctx)

export const getRecipeController: Controller<
  unknown,
  unknown,
  z.infer<typeof recipeItemParams>
> = async ({ ctx, params }) => getRecipe(ctx, params.itemId)

export const setRecipeController: Controller<
  z.infer<typeof recipeBody>,
  unknown,
  z.infer<typeof recipeItemParams>
> = async ({ ctx, params, body, requestId }) =>
  setRecipe(ctx, params.itemId, body.lines, requestId)
