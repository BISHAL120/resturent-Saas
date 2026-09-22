"use client"

/**
 * Inventory client — tabbed view (Ingredients / Suppliers / Purchase orders).
 *
 * Recipes get their own page at `/dashboard/inventory/recipes`. Stock
 * movements don't have a standalone list endpoint that's useful from the
 * dashboard yet (it's per-ingredient), so we hide that tab for now.
 */
import * as React from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DataTable,
  type DataTableColumn,
} from "@/components/dashboard/data-table"
import { EmptyState } from "@/components/dashboard/empty-state"
import { Button } from "@/components/ui/button"
import { useActiveBranch } from "@/components/dashboard/queries/use-active-branch"
import {
  useIngredients,
  usePurchaseOrders,
  useSuppliers,
  type Ingredient,
  type PurchaseOrder,
  type Supplier,
} from "@/components/dashboard/queries/inventory"

function formatMoney(minor: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(minor / 100)
  } catch {
    return `${(minor / 100).toFixed(0)}`
  }
}

export function InventoryClient() {
  const { branchId, isLoading: branchLoading } = useActiveBranch()

  if (branchLoading) return <div className="text-[13px] text-muted-foreground">Loading…</div>
  if (!branchId) {
    return (
      <EmptyState
        title="No branch selected"
        description="Inventory is tracked per branch. Create one from Settings."
      />
    )
  }

  return (
    <Tabs defaultValue="ingredients" className="space-y-4">
      <TabsList className="rounded-xl">
        <TabsTrigger value="ingredients" className="rounded-lg">
          Ingredients
        </TabsTrigger>
        <TabsTrigger value="suppliers" className="rounded-lg">
          Suppliers
        </TabsTrigger>
        <TabsTrigger value="po" className="rounded-lg">
          Purchase orders
        </TabsTrigger>
      </TabsList>

      <TabsContent value="ingredients">
        <IngredientsTab branchId={branchId} />
      </TabsContent>
      <TabsContent value="suppliers">
        <SuppliersTab />
      </TabsContent>
      <TabsContent value="po">
        <PurchaseOrdersTab branchId={branchId} />
      </TabsContent>
    </Tabs>
  )
}

function IngredientsTab({ branchId }: { branchId: string }) {
  const ingredients = useIngredients({ branchId })
  const rows = ingredients.data ?? []
  // We don't currently expose current stock on the ingredient list
  // endpoint, so the table can't compute "below reorder" on its own.
  // Surfacing that count here would be misleading, so we just show the
  // total until the API returns current quantity.
  const reorderConfiguredCount = rows.filter((i) => i.reorderLevel > 0).length

  const columns = React.useMemo<Array<DataTableColumn<Ingredient>>>(
    () => [
      {
        id: "name",
        header: "Name",
        cell: (r) => (
          <div>
            <div className="font-medium">{r.name}</div>
            <div className="text-[11px] text-muted-foreground font-mono">
              {r.sku}
              {r.category ? ` · ${r.category}` : ""}
            </div>
          </div>
        ),
        sortValue: (r) => r.name,
      },
      {
        id: "base",
        header: "Base unit",
        cell: (r) => <span className="text-[12px]">{r.baseUnit}</span>,
      },
      {
        id: "reorder",
        header: "Reorder level",
        align: "right",
        cell: (r) => (
          <span className="tabular-nums text-[12px]">
            {r.reorderLevel} {r.baseUnit}
          </span>
        ),
        sortValue: (r) => r.reorderLevel,
      },
      {
        id: "cost",
        header: "Last cost",
        align: "right",
        cell: (r) => (
          <span className="tabular-nums text-[12px]">
            {r.lastCostPerBase > 0 ? `$${r.lastCostPerBase.toFixed(2)}` : "—"}
          </span>
        ),
        sortValue: (r) => r.lastCostPerBase,
      },
      {
        id: "movements",
        header: "Movements",
        align: "right",
        cell: (r) => (
          <span className="tabular-nums text-[12px] text-muted-foreground">
            {r._count?.stockMovements ?? 0}
          </span>
        ),
        sortValue: (r) => r._count?.stockMovements ?? 0,
      },
    ],
    [],
  )

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-[12px] text-muted-foreground">
          {rows.length} ingredient{rows.length === 1 ? "" : "s"}
          {reorderConfiguredCount > 0 &&
            ` · ${reorderConfiguredCount} with reorder level set`}
        </div>
        <Button className="rounded-xl" disabled>
          + Add ingredient
        </Button>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        loading={ingredients.isLoading}
        getRowId={(r) => r.id}
        defaultSort={{ id: "name", dir: "asc" }}
        emptyState={
          <EmptyState
            title="No ingredients yet"
            description="Add ingredients to start tracking stock and recipes."
          />
        }
      />
    </div>
  )
}

function SuppliersTab() {
  const suppliers = useSuppliers()
  const rows = suppliers.data ?? []
  const columns = React.useMemo<Array<DataTableColumn<Supplier>>>(
    () => [
      {
        id: "name",
        header: "Name",
        cell: (r) => (
          <div>
            <div className="font-medium">{r.name}</div>
            {r.contactName && (
              <div className="text-[11px] text-muted-foreground">
                {r.contactName}
              </div>
            )}
          </div>
        ),
        sortValue: (r) => r.name,
      },
      { id: "phone", header: "Phone", cell: (r) => r.phone ?? "—" },
      { id: "email", header: "Email", cell: (r) => r.email ?? "—" },
      {
        id: "lead",
        header: "Lead time",
        align: "right",
        cell: (r) => (
          <span className="text-[12px] text-muted-foreground">
            {r.leadTimeDays != null ? `${r.leadTimeDays} days` : "—"}
          </span>
        ),
        sortValue: (r) => r.leadTimeDays ?? -1,
      },
    ],
    [],
  )
  return (
    <DataTable
      columns={columns}
      rows={rows}
      loading={suppliers.isLoading}
      getRowId={(r) => r.id}
      defaultSort={{ id: "name", dir: "asc" }}
      emptyState={
        <EmptyState
          title="No suppliers"
          description="Add suppliers to issue purchase orders."
        />
      }
    />
  )
}

function PurchaseOrdersTab({ branchId }: { branchId: string }) {
  const pos = usePurchaseOrders({ branchId })
  const rows = pos.data ?? []
  const totalValue = rows
    .filter((p) => p.status !== "cancelled")
    .reduce((s, p) => s + p.totalAmount, 0)

  const columns = React.useMemo<Array<DataTableColumn<PurchaseOrder>>>(
    () => [
      {
        id: "poNumber",
        header: "PO #",
        cell: (r) => (
          <span className="font-mono text-[12px]">{r.poNumber}</span>
        ),
        sortValue: (r) => r.poNumber,
      },
      {
        id: "status",
        header: "Status",
        cell: (r) => (
          <span className="text-[12px] capitalize">
            {r.status.replace("_", " ")}
          </span>
        ),
        sortValue: (r) => r.status,
      },
      {
        id: "total",
        header: "Total",
        align: "right",
        cell: (r) => (
          <span className="tabular-nums text-[12px]">
            {formatMoney(r.totalAmount, r.currency)}
          </span>
        ),
        sortValue: (r) => r.totalAmount,
      },
      {
        id: "expected",
        header: "Expected",
        cell: (r) =>
          r.expectedAt ? (
            <span className="text-[12px]">
              {new Date(r.expectedAt).toLocaleDateString()}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
        sortValue: (r) => r.expectedAt ?? "",
      },
    ],
    [],
  )

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-[12px] text-muted-foreground">
          {rows.length} order{rows.length === 1 ? "" : "s"} ·{" "}
          {formatMoney(totalValue, "USD")} open
        </div>
        <Button className="rounded-xl" disabled>
          + New PO
        </Button>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        loading={pos.isLoading}
        getRowId={(r) => r.id}
        defaultSort={{ id: "expected", dir: "asc" }}
        emptyState={
          <EmptyState
            title="No purchase orders"
            description="Raise a PO to start receiving stock."
          />
        }
      />
    </div>
  )
}
