import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import {
  createIngredientContract,
  createMovementContract,
  getRecipeContract,
  listIngredientsContract,
  listMovementsContract,
  lowStockContract,
  setRecipeContract,
  updateIngredientContract,
} from "./inventory.contracts"
import {
  createIngredientController,
  createMovementController,
  getRecipeController,
  listIngredientsController,
  listMovementsController,
  lowStockController,
  setRecipeController,
  updateIngredientController,
} from "./inventory.controller"

export const inventoryRouter = Router()

inventoryRouter.get(
  "/api/v1/admin/inventory/ingredients",
  defineRoute(listIngredientsContract, listIngredientsController),
)
inventoryRouter.post(
  "/api/v1/admin/inventory/ingredients",
  defineRoute(createIngredientContract, createIngredientController),
)
inventoryRouter.patch(
  "/api/v1/admin/inventory/ingredients/:ingredientId",
  defineRoute(updateIngredientContract, updateIngredientController),
)
inventoryRouter.post(
  "/api/v1/admin/inventory/ingredients/:ingredientId/movements",
  defineRoute(createMovementContract, createMovementController),
)
inventoryRouter.get(
  "/api/v1/admin/inventory/movements",
  defineRoute(listMovementsContract, listMovementsController),
)
inventoryRouter.get(
  "/api/v1/admin/inventory/low-stock",
  defineRoute(lowStockContract, lowStockController),
)
inventoryRouter.get(
  "/api/v1/admin/menu/items/:itemId/recipe",
  defineRoute(getRecipeContract, getRecipeController),
)
inventoryRouter.put(
  "/api/v1/admin/menu/items/:itemId/recipe",
  defineRoute(setRecipeContract, setRecipeController),
)
