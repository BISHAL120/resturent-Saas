import { prisma } from "@/lib/prisma"

const itemSelect = {
  id: true,
  categoryId: true,
  name: true,
  description: true,
  priceMinor: true,
  station: true,
  available: true,
  featured: true,
  soldOutUntil: true,
  position: true,
} as const

const categorySelect = {
  id: true,
  name: true,
  slug: true,
  position: true,
  active: true,
} as const

export function listCategories(organizationId: string, activeOnly = false) {
  return prisma.menuCategory.findMany({
    where: { organizationId, ...(activeOnly ? { active: true } : {}) },
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: {
      ...categorySelect,
      items: {
        orderBy: [{ position: "asc" }, { name: "asc" }],
        select: itemSelect,
      },
    },
  })
}

export function findCategory(organizationId: string, categoryId: string) {
  return prisma.menuCategory.findFirst({
    where: { id: categoryId, organizationId },
    select: categorySelect,
  })
}

export function countCategoryItems(organizationId: string, categoryId: string) {
  return prisma.menuItem.count({ where: { organizationId, categoryId } })
}

export function createCategory(
  organizationId: string,
  data: { name: string; slug: string; position: number },
) {
  return prisma.menuCategory.create({
    data: { organizationId, ...data },
    select: categorySelect,
  })
}

export async function updateCategory(
  organizationId: string,
  categoryId: string,
  data: { name?: string; position?: number; active?: boolean },
) {
  const result = await prisma.menuCategory.updateMany({
    where: { id: categoryId, organizationId },
    data,
  })
  if (result.count === 0) return null
  return findCategory(organizationId, categoryId)
}

export async function deleteCategory(
  organizationId: string,
  categoryId: string,
): Promise<number> {
  const result = await prisma.menuCategory.deleteMany({
    where: { id: categoryId, organizationId },
  })
  return result.count
}

export function findItem(organizationId: string, itemId: string) {
  return prisma.menuItem.findFirst({
    where: { id: itemId, organizationId },
    select: itemSelect,
  })
}

export function createItem(
  organizationId: string,
  data: {
    categoryId: string
    name: string
    description?: string
    priceMinor: number
    station?: string
    available?: boolean
    featured?: boolean
    position?: number
  },
) {
  return prisma.menuItem.create({
    data: {
      organizationId,
      categoryId: data.categoryId,
      name: data.name,
      description: data.description,
      priceMinor: data.priceMinor,
      station: data.station ?? "Main",
      available: data.available ?? true,
      featured: data.featured ?? false,
      position: data.position ?? 0,
    },
    select: itemSelect,
  })
}

export async function updateItem(
  organizationId: string,
  itemId: string,
  data: {
    categoryId?: string
    name?: string
    description?: string
    priceMinor?: number
    station?: string
    available?: boolean
    featured?: boolean
    position?: number
  },
) {
  const result = await prisma.menuItem.updateMany({
    where: { id: itemId, organizationId },
    data: { ...data, version: { increment: 1 } },
  })
  if (result.count === 0) return null
  return findItem(organizationId, itemId)
}

export async function setItemAvailability(
  organizationId: string,
  itemId: string,
  available: boolean,
  soldOutUntil: Date | null,
) {
  const result = await prisma.menuItem.updateMany({
    where: { id: itemId, organizationId },
    data: { available, soldOutUntil, version: { increment: 1 } },
  })
  if (result.count === 0) return null
  return findItem(organizationId, itemId)
}

export async function deleteItem(
  organizationId: string,
  itemId: string,
): Promise<number> {
  const result = await prisma.menuItem.deleteMany({
    where: { id: itemId, organizationId },
  })
  return result.count
}