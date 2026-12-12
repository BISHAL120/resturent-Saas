import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import {
  adminAvailabilityContract,
  adminMenuContract,
  createCategoryContract,
  createItemContract,
  deleteCategoryContract,
  deleteItemContract,
  managerAvailabilityContract,
  managerAvailabilityListContract,
  updateCategoryContract,
  updateItemContract,
  waiterMenuContract,
} from "./catalog.contracts"
import {
  availabilityController,
  createCategoryController,
  createItemController,
  deleteCategoryController,
  deleteItemController,
  getAdminMenuController,
  getManagerAvailabilityController,
  getWaiterMenuController,
  updateCategoryController,
  updateItemController,
} from "./catalog.controller"

export const catalogRouter = Router()

catalogRouter.get("/api/v1/admin/menu", defineRoute(adminMenuContract, getAdminMenuController))
catalogRouter.post(
  "/api/v1/admin/menu/categories",
  defineRoute(createCategoryContract, createCategoryController),
)
catalogRouter.patch(
  "/api/v1/admin/menu/categories/:categoryId",
  defineRoute(updateCategoryContract, updateCategoryController),
)
catalogRouter.delete(
  "/api/v1/admin/menu/categories/:categoryId",
  defineRoute(deleteCategoryContract, deleteCategoryController),
)
catalogRouter.post(
  "/api/v1/admin/menu/items",
  defineRoute(createItemContract, createItemController),
)
catalogRouter.patch(
  "/api/v1/admin/menu/items/:itemId",
  defineRoute(updateItemContract, updateItemController),
)
catalogRouter.delete(
  "/api/v1/admin/menu/items/:itemId",
  defineRoute(deleteItemContract, deleteItemController),
)
catalogRouter.patch(
  "/api/v1/admin/menu/items/:itemId/availability",
  defineRoute(adminAvailabilityContract, availabilityController),
)
catalogRouter.get(
  "/api/v1/manager/menu/availability",
  defineRoute(managerAvailabilityListContract, getManagerAvailabilityController),
)
catalogRouter.patch(
  "/api/v1/manager/menu/items/:itemId/availability",
  defineRoute(managerAvailabilityContract, availabilityController),
)
catalogRouter.get("/api/v1/waiter/menu", defineRoute(waiterMenuContract, getWaiterMenuController))
