import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

type Db = Prisma.TransactionClient | typeof prisma

const ingredientSelect = {
  id: true,
  name: true,
  sku: true,
  unit: true,
  category: true,
  reorderLevel: true,
  quantity: true,
  costPerUnitMinor: true,
  active: true,
  updatedAt: true,
} as const

export function listIngredients(organizationId: string) {
  return prisma.ingredient.findMany({
    where: { organizationId },
    orderBy: [{ name: "asc" }],
    select: ingredientSelect,
  })
}

export function findIngredient(
  organizationId: string,
  ingredientId: string,
  db: Db = prisma,
) {
  return db.ingredient.findFirst({
    where: { id: ingredientId, organizationId },
    select: ingredientSelect,
  })
}

export function createIngredient(
  organizationId: string,
  data: {
    name: string
    sku: string
    unit: string
    category?: string
    reorderLevel: number
    quantity?: number
    costPerUnitMinor?: number
  },
) {
  return prisma.ingredient.create({
    data: {
      organizationId,
      name: data.name,
      sku: data.sku,
      unit: data.unit,
      category: data.category,
      reorderLevel: data.reorderLevel,
      quantity: data.quantity ?? 0,
      costPerUnitMinor: data.costPerUnitMinor ?? 0,
    },
    select: ingredientSelect,
  })
}

export async function updateIngredient(
  organizationId: string,
  ingredientId: string,
  data: Prisma.IngredientUpdateManyMutationInput,
) {
  const result = await prisma.ingredient.updateMany({
    where: { id: ingredientId, organizationId },
    data,
  })
  if (result.count === 0) return null
  return findIngredient(organizationId, ingredientId)
}

export function createMovement(
  db: Db,
  data: {
    organizationId: string
    ingredientId: string
    delta: number
    type: "receipt" | "usage" | "waste" | "adjustment" | "returned"
    reason?: string
    orderId?: string
    createdById?: string | null
  },
) {
  return db.stockMovement.create({
    data: {
      organizationId: data.organizationId,
      ingredientId: data.ingredientId,
      delta: data.delta,
      type: data.type,
      reason: data.reason,
      orderId: data.orderId,
      createdById: data.createdById ?? null,
    },
    select: {
      id: true,
      ingredientId: true,
      delta: true,
      type: true,
      reason: true,
      orderId: true,
      createdAt: true,
    },
  })
}

export function listMovements(
  organizationId: string,
  filters: { ingredientId?: string; type?: string },
  take: number,
  cursorWhere: Prisma.StockMovementWhereInput,
) {
  return prisma.stockMovement.findMany({
    where: {
      organizationId,
      ...(filters.ingredientId ? { ingredientId: filters.ingredientId } : {}),
      ...(filters.type ? { type: filters.type as never } : {}),
      ...cursorWhere,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: {
      id: true,
      ingredientId: true,
      delta: true,
      type: true,
      reason: true,
      orderId: true,
      createdAt: true,
      ingredient: { select: { name: true, unit: true } },
    },
  })
}

export function recipeLines(organizationId: string, menuItemId: string) {
  return prisma.recipeLine.findMany({
    where: { organizationId, menuItemId },
    orderBy: { ingredient: { name: "asc" } },
    select: {
      id: true,
      ingredientId: true,
      quantity: true,
      ingredient: { select: { name: true, unit: true } },
    },
  })
}

export async function replaceRecipe(
  tx: Prisma.TransactionClient,
  organizationId: string,
  menuItemId: string,
  lines: Array<{ ingredientId: string; quantity: number }>,
) {
  await tx.recipeLine.deleteMany({ where: { organizationId, menuItemId } })
  if (lines.length > 0) {
    await tx.recipeLine.createMany({
      data: lines.map((line) => ({
        organizationId,
        menuItemId,
        ingredientId: line.ingredientId,
        quantity: line.quantity,
      })),
    })
  }
}