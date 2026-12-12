/**
 * Inventory service: ingredients, stock ledger, recipes and order deductions.
 *
 * Stock is allowed to go negative (common in service); low-stock alerts surface
 * it instead of blocking order acceptance.
 */
import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { recordAudit } from "@/lib/platform/audit"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import {
  afterCursor,
  decodeCursor,
  encodeCursor,
  limitFrom,
} from "@/lib/platform/pagination"

import {
  createIngredient,
  createMovement,
  findIngredient,
  listIngredients,
  listMovements,
  recipeLines,
  replaceRecipe,
  updateIngredient,
} from "./inventory.repository"

export type IngredientDto = {
  id: string
  name: string
  sku: string
  unit: string
  category: string | null
  reorderLevel: number
  quantity: number
  costPerUnitMinor: number
  active: boolean
  lowStock: boolean
  updatedAt: Date
}

export type RecipeLineDto = {
  id: string
  ingredientId: string
  ingredientName: string
  unit: string
  quantity: number
}

function actorRole(ctx: ApiContext): string {
  return ctx.member?.roles.join(",") ?? "Admin"
}

function auditBase(ctx: ApiContext, requestId: string) {
  return {
    organizationId: ctx.tenant.id,
    actorId: ctx.user?.id ?? null,
    actorRole: actorRole(ctx),
    requestId,
  }
}

function withLowStock<T extends { quantity: number; reorderLevel: number }>(
  row: T,
): T & { lowStock: boolean } {
  return { ...row, lowStock: row.quantity <= row.reorderLevel }
}

export async function getIngredients(ctx: ApiContext): Promise<IngredientDto[]> {
  const rows = await listIngredients(ctx.tenant.id)
  return rows.map(withLowStock)
}

export async function addIngredient(
  ctx: ApiContext,
  input: {
    name: string
    sku: string
    unit: string
    category?: string
    reorderLevel: number
    quantity?: number
    costPerUnitMinor?: number
  },
  requestId: string,
): Promise<IngredientDto> {
  return prisma.$transaction(async (tx) => {
    const created = await createIngredient(ctx.tenant.id, input)
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "ingredient.created",
      entityType: "Ingredient",
      entityId: created.id,
      after: created,
    })
    return withLowStock(created)
  })
}

export async function editIngredient(
  ctx: ApiContext,
  ingredientId: string,
  input: {
    name?: string
    unit?: string
    category?: string | null
    reorderLevel?: number
    costPerUnitMinor?: number
    active?: boolean
  },
  requestId: string,
): Promise<IngredientDto> {
  const before = await findIngredient(ctx.tenant.id, ingredientId)
  if (!before) throw new AppError("NOT_FOUND", "Ingredient not found.")

  return prisma.$transaction(async (tx) => {
    const after = await updateIngredient(ctx.tenant.id, ingredientId, input)
    if (!after) throw new AppError("NOT_FOUND", "Ingredient not found.")
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "ingredient.updated",
      entityType: "Ingredient",
      entityId: ingredientId,
      before,
      after: input,
    })
    return withLowStock(after)
  })
}

export async function addStockMovement(
  ctx: ApiContext,
  ingredientId: string,
  input: {
    type: "receipt" | "waste" | "adjustment" | "returned"
    delta: number
    reason?: string
  },
  requestId: string,
) {
  const ingredient = await findIngredient(ctx.tenant.id, ingredientId)
  if (!ingredient) throw new AppError("NOT_FOUND", "Ingredient not found.")

  return prisma.$transaction(async (tx) => {
    await tx.ingredient.updateMany({
      where: { id: ingredientId, organizationId: ctx.tenant.id },
      data: { quantity: { increment: input.delta } },
    })
    const movement = await createMovement(tx, {
      organizationId: ctx.tenant.id,
      ingredientId,
      delta: input.delta,
      type: input.type,
      reason: input.reason,
      createdById: ctx.user?.id ?? null,
    })
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "stock.movement",
      entityType: "Ingredient",
      entityId: ingredientId,
      after: { delta: input.delta, type: input.type, reason: input.reason },
    })
    const updated = await findIngredient(ctx.tenant.id, ingredientId, tx)
    return { movement, ingredient: updated ? withLowStock(updated) : null }
  })
}

export async function movementPage(
  ctx: ApiContext,
  filters: {
    ingredientId?: string
    type?: string
    limit?: number
    cursor?: string
  },
) {
  const limit = limitFrom(filters.limit)
  const cursor = decodeCursor(filters.cursor)
  const rows = await listMovements(ctx.tenant.id, filters, limit + 1, afterCursor(cursor))
  const hasMore = rows.length > limit
  const page = hasMore ? rows.slice(0, limit) : rows
  const last = page[page.length - 1]
  return {
    items: page,
    nextCursor:
      hasMore && last ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null,
  }
}

export async function getLowStock(ctx: ApiContext): Promise<IngredientDto[]> {
  const rows = await listIngredients(ctx.tenant.id)
  return rows.filter((row) => row.quantity <= row.reorderLevel).map(withLowStock)
}

export async function getRecipe(
  ctx: ApiContext,
  menuItemId: string,
): Promise<RecipeLineDto[]> {
  const item = await prisma.menuItem.findFirst({
    where: { id: menuItemId, organizationId: ctx.tenant.id },
    select: { id: true },
  })
  if (!item) throw new AppError("NOT_FOUND", "Menu item not found.")

  const rows = await recipeLines(ctx.tenant.id, menuItemId)
  return rows.map((row) => ({
    id: row.id,
    ingredientId: row.ingredientId,
    ingredientName: row.ingredient.name,
    unit: row.ingredient.unit,
    quantity: row.quantity,
  }))
}

export async function setRecipe(
  ctx: ApiContext,
  menuItemId: string,
  lines: Array<{ ingredientId: string; quantity: number }>,
  requestId: string,
): Promise<RecipeLineDto[]> {
  const item = await prisma.menuItem.findFirst({
    where: { id: menuItemId, organizationId: ctx.tenant.id },
    select: { id: true },
  })
  if (!item) throw new AppError("NOT_FOUND", "Menu item not found.")

  const unique = new Set(lines.map((line) => line.ingredientId))
  if (unique.size !== lines.length) {
    throw new AppError("VALIDATION_ERROR", "Each ingredient can appear once.", {
      fields: { lines: "Remove duplicate ingredients." },
    })
  }

  const ingredients = await prisma.ingredient.findMany({
    where: { organizationId: ctx.tenant.id, id: { in: [...unique] } },
    select: { id: true },
  })
  if (ingredients.length !== unique.size) {
    throw new AppError("NOT_FOUND", "One of the ingredients was not found.")
  }

  await prisma.$transaction(async (tx) => {
    await replaceRecipe(tx, ctx.tenant.id, menuItemId, lines)
    await recordAudit(tx, {
      ...auditBase(ctx, requestId),
      action: "recipe.replaced",
      entityType: "MenuItem",
      entityId: menuItemId,
      after: { lines: lines.length },
    })
  })

  return getRecipe(ctx, menuItemId)
}

/**
 * Deduct recipe ingredients when an order is accepted. Runs inside the order
 * transaction; usage movements double as the idempotency marker.
 */
export async function deductForOrder(
  tx: Prisma.TransactionClient,
  organizationId: string,
  orderId: string,
  createdById: string | null,
): Promise<void> {
  const existing = await tx.stockMovement.count({
    where: { organizationId, orderId, type: "usage" },
  })
  if (existing > 0) return

  const items = await tx.orderItem.findMany({
    where: { organizationId, orderId, status: { not: "cancelled" } },
    select: { menuItemId: true, quantity: true },
  })
  const menuItemIds = [
    ...new Set(
      items
        .map((item) => item.menuItemId)
        .filter((id): id is string => Boolean(id)),
    ),
  ]
  if (menuItemIds.length === 0) return

  const recipes = await tx.recipeLine.findMany({
    where: { organizationId, menuItemId: { in: menuItemIds } },
    select: { menuItemId: true, ingredientId: true, quantity: true },
  })
  if (recipes.length === 0) return

  const perItem = new Map<string, number>()
  for (const item of items) {
    if (!item.menuItemId) continue
    const factor = item.quantity
    for (const line of recipes) {
      if (line.menuItemId !== item.menuItemId) continue
      perItem.set(
        line.ingredientId,
        (perItem.get(line.ingredientId) ?? 0) + line.quantity * factor,
      )
    }
  }

  for (const [ingredientId, quantity] of perItem) {
    if (quantity <= 0) continue
    await tx.ingredient.updateMany({
      where: { id: ingredientId, organizationId },
      data: { quantity: { decrement: quantity } },
    })
    await createMovement(tx, {
      organizationId,
      ingredientId,
      delta: -quantity,
      type: "usage",
      reason: "Order " + orderId,
      orderId,
      createdById,
    })
  }
}

/** Reverse usage movements when an accepted order is cancelled. */
export async function restoreForOrder(
  tx: Prisma.TransactionClient,
  organizationId: string,
  orderId: string,
  createdById: string | null,
): Promise<void> {
  const already = await tx.stockMovement.count({
    where: { organizationId, orderId, type: "returned" },
  })
  if (already > 0) return

  const usages = await tx.stockMovement.findMany({
    where: { organizationId, orderId, type: "usage" },
    select: { ingredientId: true, delta: true },
  })

  for (const usage of usages) {
    const restore = -usage.delta
    if (restore <= 0) continue
    await tx.ingredient.updateMany({
      where: { id: usage.ingredientId, organizationId },
      data: { quantity: { increment: restore } },
    })
    await createMovement(tx, {
      organizationId,
      ingredientId: usage.ingredientId,
      delta: restore,
      type: "returned",
      reason: "Cancelled order " + orderId,
      orderId,
      createdById,
    })
  }
}