import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  addCategory,
  addItem,
  changeAvailability,
  editCategory,
  editItem,
  getAdminMenu,
  getManagerAvailability,
  getWaiterMenu,
  removeCategory,
  removeItem,
} from "./catalog.service"
import {
  availabilityBody,
  categoryParams,
  createCategoryBody,
  createItemBody,
  itemParams,
  updateCategoryBody,
  updateItemBody,
} from "./catalog.contracts"

export const getAdminMenuController: Controller = async ({ ctx }) =>
  getAdminMenu(ctx)

export const getManagerAvailabilityController: Controller = async ({ ctx }) =>
  getManagerAvailability(ctx)

export const getWaiterMenuController: Controller = async ({ ctx }) =>
  getWaiterMenu(ctx)

export const createCategoryController: Controller<
  z.infer<typeof createCategoryBody>
> = async ({ ctx, body, requestId }) => addCategory(ctx, body, requestId)

export const updateCategoryController: Controller<
  z.infer<typeof updateCategoryBody>,
  unknown,
  z.infer<typeof categoryParams>
> = async ({ ctx, params, body, requestId }) =>
  editCategory(ctx, params.categoryId, body, requestId)

export const deleteCategoryController: Controller<
  unknown,
  unknown,
  z.infer<typeof categoryParams>
> = async ({ ctx, params, requestId }) =>
  removeCategory(ctx, params.categoryId, requestId)

export const createItemController: Controller<
  z.infer<typeof createItemBody>
> = async ({ ctx, body, requestId }) => addItem(ctx, body, requestId)

export const updateItemController: Controller<
  z.infer<typeof updateItemBody>,
  unknown,
  z.infer<typeof itemParams>
> = async ({ ctx, params, body, requestId }) =>
  editItem(ctx, params.itemId, body, requestId)

export const deleteItemController: Controller<
  unknown,
  unknown,
  z.infer<typeof itemParams>
> = async ({ ctx, params, requestId }) =>
  removeItem(ctx, params.itemId, requestId)

export const availabilityController: Controller<
  z.infer<typeof availabilityBody>,
  unknown,
  z.infer<typeof itemParams>
> = async ({ ctx, params, body, requestId }) =>
  changeAvailability(ctx, params.itemId, body, requestId)
