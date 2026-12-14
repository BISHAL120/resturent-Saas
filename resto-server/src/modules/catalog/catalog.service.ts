/**
 * Catalog service: menu categories, items and availability.
 * Every read/write is scoped by the caller's organization.
 */
import { prisma } from "@/lib/prisma"
import { recordAudit } from "@/lib/platform/audit"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"

import {
  countCategoryItems,
  createCategory,
  createItem,
  deleteCategory,
  deleteItem,
  findCategory,
  findItem,
  listCategories,
  setItemAvailability,
  updateCategory,
  updateItem,
} from "./catalog.repository"
import { categorySlug, isVisibleToGuests, parseSoldOutUntil } from "./catalog.rules"

export type ItemDto = {
  id: string
  categoryId: string
  name: string
  description: string | null
  priceMinor: number
  station: string
  available: boolean
  featured: boolean
  soldOutUntil: Date | null
  position: number
}

export type CategoryDto = {
  id: string
  name: string
  slug: string
  position: number
  active: boolean
  items: ItemDto[]
}

function actorRole(ctx: ApiContext): string {
  return ctx.member?.roles.join(",") ?? "Member"
}

function auditBase(ctx: ApiContext, requestId: string) {
  return {
    organizationId: ctx.tenant.id,
    actorId: ctx.user?.id ?? null,
    actorRole: actorRole(ctx),
    requestId,
  }
}

export async function getAdminMenu(ctx: ApiContext): Promise<CategoryDto[]> {
  return listCategories(ctx.tenant.id)
}

export async function getManagerAvailability(
  ctx: ApiContext,
): Promise<CategoryDto[]> {
  const categories = await listCategories(ctx.tenant.id)
  return categories.filter((category) => category.active)
}

export async function getWaiterMenu(ctx: ApiContext): Promise<CategoryDto[]> {
  const categories = await listCategories(ctx.tenant.id, true)
  return categories
    .map((category) => ({
      ...category,
      items: category.items.filter((item) => isVisibleToGuests(item)),
    }))
    .filter((category) => category.items.length > 0)
}

export async function addCategory(
  ctx: ApiContext,
  input: { name: string; position?: number },
  requestId: string,
): Promise<CategoryDto> {
  const slug = categorySlug(input.name)
  if (!slug) {
    throw new AppError("VALIDATION_ERROR", "Enter a category name.", {
      fields: { name: "Use letters or numbers." },
    })
  }

  const category = await prisma.$transaction(async (tx) => {
    const created = await createCategory(ctx.tenant.id, {
      name: input.name,
      slug,
      position: input.position ?? 0,
    })
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "menu.category.created",
      entityType: "MenuCategory",
      entityId: created.id,
      after: created,
    })
    return created
  })

  return { ...category, items: [] }
}

export async function editCategory(
  ctx: ApiContext,
  categoryId: string,
  input: { name?: string; position?: number; active?: boolean },
  requestId: string,
): Promise<CategoryDto> {
  const existing = await findCategory(ctx.tenant.id, categoryId)
  if (!existing) throw new AppError("NOT_FOUND", "Category not found.")

  const updated = await prisma.$transaction(async (tx) => {
    const result = await updateCategory(ctx.tenant.id, categoryId, input)
    if (!result) throw new AppError("NOT_FOUND", "Category not found.")
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "menu.category.updated",
      entityType: "MenuCategory",
      entityId: categoryId,
      before: existing,
      after: result,
    })
    return result
  })

  return { ...updated, items: [] }
}

export async function removeCategory(
  ctx: ApiContext,
  categoryId: string,
  requestId: string,
): Promise<{ deleted: true }> {
  const existing = await findCategory(ctx.tenant.id, categoryId)
  if (!existing) throw new AppError("NOT_FOUND", "Category not found.")

  const itemCount = await countCategoryItems(ctx.tenant.id, categoryId)
  if (itemCount > 0) {
    throw new AppError(
      "STATE_CONFLICT",
      "Move or delete the category's items before deleting it.",
    )
  }

  await prisma.$transaction(async (tx) => {
    await deleteCategory(ctx.tenant.id, categoryId)
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "menu.category.deleted",
      entityType: "MenuCategory",
      entityId: categoryId,
      before: existing,
    })
  })
  return { deleted: true }
}

export async function addItem(
  ctx: ApiContext,
  input: {
    categoryId: string
    name: string
    description?: string
    priceMinor: number
    station?: string
    available?: boolean
    featured?: boolean
    position?: number
  },
  requestId: string,
): Promise<ItemDto> {
  const category = await findCategory(ctx.tenant.id, input.categoryId)
  if (!category) throw new AppError("NOT_FOUND", "Category not found.")

  return prisma.$transaction(async (tx) => {
    const created = await createItem(ctx.tenant.id, input)
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "menu.item.created",
      entityType: "MenuItem",
      entityId: created.id,
      after: created,
    })
    return created
  })
}

export async function editItem(
  ctx: ApiContext,
  itemId: string,
  input: {
    categoryId?: string
    name?: string
    description?: string
    priceMinor?: number
    station?: string
    available?: boolean
    featured?: boolean
    position?: number
  },
  requestId: string,
): Promise<ItemDto> {
  const existing = await findItem(ctx.tenant.id, itemId)
  if (!existing) throw new AppError("NOT_FOUND", "Menu item not found.")

  if (input.categoryId && input.categoryId !== existing.categoryId) {
    const category = await findCategory(ctx.tenant.id, input.categoryId)
    if (!category) throw new AppError("NOT_FOUND", "Category not found.")
  }

  return prisma.$transaction(async (tx) => {
    const updated = await updateItem(ctx.tenant.id, itemId, input)
    if (!updated) throw new AppError("NOT_FOUND", "Menu item not found.")
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "menu.item.updated",
      entityType: "MenuItem",
      entityId: itemId,
      before: existing,
      after: updated,
    })
    return updated
  })
}

export async function removeItem(
  ctx: ApiContext,
  itemId: string,
  requestId: string,
): Promise<{ deleted: true }> {
  const existing = await findItem(ctx.tenant.id, itemId)
  if (!existing) throw new AppError("NOT_FOUND", "Menu item not found.")

  await prisma.$transaction(async (tx) => {
    await deleteItem(ctx.tenant.id, itemId)
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "menu.item.deleted",
      entityType: "MenuItem",
      entityId: itemId,
      before: existing,
    })
  })
  return { deleted: true }
}

export async function changeAvailability(
  ctx: ApiContext,
  itemId: string,
  input: { available: boolean; soldOutUntil?: string | null },
  requestId: string,
): Promise<ItemDto> {
  const existing = await findItem(ctx.tenant.id, itemId)
  if (!existing) throw new AppError("NOT_FOUND", "Menu item not found.")

  let soldOutUntil: Date | null
  try {
    soldOutUntil = parseSoldOutUntil(input.available, input.soldOutUntil)
  } catch {
    throw new AppError("VALIDATION_ERROR", "Enter a valid sold-out time.", {
      fields: { soldOutUntil: "Use an ISO date-time." },
    })
  }

  return prisma.$transaction(async (tx) => {
    const updated = await setItemAvailability(ctx.tenant.id, itemId, input.available, soldOutUntil)
    if (!updated) throw new AppError("NOT_FOUND", "Menu item not found.")
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "menu.availability.updated",
      entityType: "MenuItem",
      entityId: itemId,
      before: { available: existing.available, soldOutUntil: existing.soldOutUntil },
      after: { available: updated.available, soldOutUntil: updated.soldOutUntil },
    })
    return updated
  })
}