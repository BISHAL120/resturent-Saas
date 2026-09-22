/**
 * Tenant assertion helpers — the leaf layer of the tenant guard.
 *
 * Every authenticated route that takes a child id in its URL/body needs to
 * verify that the resource belongs to the active organization. These helpers
 * do that in ONE prisma query (selecting only the parent chain) and throw
 * `ForbiddenError` (→ 403 envelope) when the chain doesn't terminate at
 * `ctx.tenant.organizationId`.
 *
 * Why helpers: across the ~50 routes being migrated, the same parent-chain
 * lookups repeat (order → branch, menuItem → menu → branch, etc.). Keeping
 * them in one file means a change to the data model (e.g. moving an
 * organizationId onto Supplier) is one edit, not fifty.
 *
 * Usage pattern (inside a `withTenant`-wrapped handler):
 *
 *   await assertBranchChildInTenant(ctx, prisma, { table: "order", id: orderId })
 *   const order = await prisma.order.findUnique(...)
 *
 * The helpers throw — they don't return rows — so the caller still queries
 * the resource itself after the assertion succeeds.
 */
import type { PrismaClient } from "@prisma/client"

import { ForbiddenError } from "./errors"
import type { TenantContext } from "./tenant-context"

/**
 * Top-level: the resource IS the org-scoped record (e.g. an Organization
 * route where the url param is the org id itself).
 */
export function assertOrgScope(
  ctx: TenantContext,
  organizationId: string,
  label = "Resource",
): void {
  if (organizationId !== ctx.organizationId) {
    throw new ForbiddenError(
      `${label} does not belong to this organization`,
    )
  }
}

/**
 * Child-of-branch: any table with a `branchId` FK. One prisma query.
 *
 * Throws `ForbiddenError("Branch not found in this organization")` when the
 * branch doesn't exist OR belongs to a different org — note the message is
 * intentionally identical in both cases so we don't leak the existence of
 * resources across tenants.
 */
export async function assertBranchInTenant(
  ctx: TenantContext,
  branchId: string,
  prisma: PrismaClient,
): Promise<void> {
  const b = await prisma.branch.findUnique({
    where: { id: branchId },
    select: { organizationId: true },
  })
  if (!b || b.organizationId !== ctx.organizationId) {
    throw new ForbiddenError("Branch not found in this organization")
  }
}

// Direct branchId models — the most common case (order, employee, offer,
// ingredient, purchaseOrder, cashDrawer, expense, serviceRequest, menu).
type BranchDirectTable =
  | "order"
  | "employee"
  | "offer"
  | "ingredient"
  | "purchaseOrder"
  | "cashDrawer"
  | "expense"
  | "serviceRequest"
  | "menu"

/**
 * Resolve a child resource to its parent branch and assert it sits in the
 * active org. Single prisma query that selects `{ branchId }` only.
 *
 * Models that DON'T have a direct `branchId` but use this helper:
 *   - `customer`   — `branchId` is the unique join key into the org
 *                    (organizations share customer id space is a separate
 *                    concern handled in the customer routes themselves;
 *                    here we just enforce "this customer belongs to a
 *                    branch in my org").
 *   - `recipe`     — joins through `menuItemId` → `Menu.branchId`.
 *   - `refund`     — joins through `orderId` → `Order.branchId`.
 *   - `payment`    — same as refund.
 */
type BranchChildTable =
  | BranchDirectTable
  | "customer"
  | "recipe"
  | "refund"
  | "payment"

const TABLE_TO_SELECT: Record<
  BranchChildTable,
  (id: string) => Record<string, unknown>
> = {
  order: (id) => ({ where: { id }, select: { branchId: true } }),
  employee: (id) => ({ where: { id }, select: { branchId: true } }),
  offer: (id) => ({ where: { id }, select: { branchId: true } }),
  ingredient: (id) => ({ where: { id }, select: { branchId: true } }),
  purchaseOrder: (id) => ({ where: { id }, select: { branchId: true } }),
  cashDrawer: (id) => ({ where: { id }, select: { branchId: true } }),
  expense: (id) => ({ where: { id }, select: { branchId: true } }),
  serviceRequest: (id) => ({ where: { id }, select: { branchId: true } }),
  menu: (id) => ({ where: { id }, select: { branchId: true } }),
  customer: (id) => ({
    where: { id },
    select: {
      orders: { select: { branchId: true }, take: 1, orderBy: { placedAt: "desc" } },
    },
  }),
  recipe: (id) => ({
    where: { id },
    select: { menuItem: { select: { menu: { select: { branchId: true } } } } },
  }),
  refund: (id) => ({
    where: { id },
    select: { order: { select: { branchId: true } } },
  }),
  payment: (id) => ({
    where: { id },
    select: { order: { select: { branchId: true } } },
  }),
}

function extractBranchId(
  table: BranchChildTable,
  row: Record<string, unknown> | null,
): string | null {
  if (!row) return null
  switch (table) {
    case "recipe":
      return (
        ((row.menuItem as { menu?: { branchId?: string } } | null)?.menu
          ?.branchId) ?? null
      )
    case "refund":
    case "payment":
      return ((row.order as { branchId?: string } | null)?.branchId) ?? null
    case "customer": {
      // Customer has no branchId; resolve via most recent order.
      // Customer with zero orders is treated as not-in-tenant (staff
      // should not reach across orgs to a never-ordered customer).
      const orders = row.orders as Array<{ branchId: string }> | undefined
      return orders?.[0]?.branchId ?? null
    }
    default:
      return (row.branchId as string | null | undefined) ?? null
  }
}

export async function assertBranchChildInTenant(
  ctx: TenantContext,
  prisma: PrismaClient,
  args: { table: BranchChildTable; id: string },
): Promise<void> {
  const argsForModel = TABLE_TO_SELECT[args.table](args.id)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const row = await (prisma as any)[args.table].findUnique(argsForModel)
  const branchId = extractBranchId(args.table, row)
  if (!branchId) {
    throw new ForbiddenError(
      `${args.table} not found in this organization`,
    )
  }
  await assertBranchInTenant(ctx, branchId, prisma)
}

/**
 * 2-jump: menuItem → menu → branch
 */
export async function assertMenuItemInTenant(
  ctx: TenantContext,
  prisma: PrismaClient,
  menuItemId: string,
): Promise<void> {
  const row = await prisma.menuItem.findUnique({
    where: { id: menuItemId },
    select: { menu: { select: { branchId: true } } },
  })
  const branchId = row?.menu?.branchId ?? null
  if (!branchId) {
    throw new ForbiddenError("MenuItem not found in this organization")
  }
  await assertBranchInTenant(ctx, branchId, prisma)
}

/**
 * 2-jump: floor / table / branchHours / entryPoint / menuItemAllergen /
 * itemAvailability / itemModifierGroup / price / orderItem / orderItemModifier /
 * orderTransition → branch
 */
type BranchChild2Jumper =
  | "floor"
  | "table"
  | "branchHours"
  | "entryPoint"

const SIMPLE_BRANCH_CHILD: Record<BranchChild2Jumper, true> = {
  floor: true,
  table: true,
  branchHours: true,
  entryPoint: true,
}

export async function assertBranchChild2JumperInTenant(
  ctx: TenantContext,
  prisma: PrismaClient,
  args: { table: BranchChild2Jumper; id: string },
): Promise<void> {
  if (!SIMPLE_BRANCH_CHILD[args.table]) {
    // Exhaustiveness — TypeScript catches a missing key here at compile time.
    throw new Error(`Unknown branch-child table: ${args.table}`)
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const row = await (prisma as any)[args.table].findUnique({
    where: { id: args.id },
    select: { branchId: true },
  })
  const branchId = (row?.branchId as string | null | undefined) ?? null
  if (!branchId) {
    throw new ForbiddenError(
      `${args.table} not found in this organization`,
    )
  }
  await assertBranchInTenant(ctx, branchId, prisma)
}

/**
 * 2-jump: category → menu → branch
 */
export async function assertCategoryInTenant(
  ctx: TenantContext,
  prisma: PrismaClient,
  categoryId: string,
): Promise<void> {
  const row = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { menu: { select: { branchId: true } } },
  })
  const branchId = row?.menu?.branchId ?? null
  if (!branchId) {
    throw new ForbiddenError("Category not found in this organization")
  }
  await assertBranchInTenant(ctx, branchId, prisma)
}

/**
 * 2-jump: menu (the wrapper) → branch
 *   (also covered by assertBranchChildInTenant with table=menu — this
 *    overload just documents the parent chain for clarity)
 */
export async function assertMenuInTenant(
  ctx: TenantContext,
  prisma: PrismaClient,
  menuId: string,
): Promise<void> {
  await assertBranchChildInTenant(ctx, prisma, {
    table: "menu",
    id: menuId,
  })
}

/**
 * 3-jump: supplier → purchaseOrder → branch
 *
 * Supplier itself has no organizationId/branchId — it joins through the
 * purchaseOrders that reference it. We resolve via the first PO that
 * mentions this supplier.
 *
 * Note: this only catches the case where the supplier IS referenced. If a
 * supplier has no POs yet, the assertion will always fail. Acceptable for
 * this milestone — every supplier a tenant uses has at least one PO; if not,
 * create the supplier via POST which already includes the branch.
 */
export async function assertSupplierInTenant(
  ctx: TenantContext,
  prisma: PrismaClient,
  supplierId: string,
): Promise<void> {
  const row = await prisma.purchaseOrder.findFirst({
    where: { supplierId },
    select: { branchId: true },
    orderBy: { createdAt: "desc" },
  })
  if (!row) {
    throw new ForbiddenError(
      "Supplier not found in this organization",
    )
  }
  await assertBranchInTenant(ctx, row.branchId, prisma)
}

/**
 * Composite: child tables with multiple valid parent shapes. Pick the
 * appropriate `assert*` per call site rather than overloading this.
 */
