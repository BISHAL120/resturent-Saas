"use client"

/**
 * Admin inventory — ingredients, manual movements, low stock and recipes.
 */
import * as React from "react"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"

import { useAdminMenu } from "./queries/catalog"
import {
  useAdminIngredients,
  useAdminMovements,
  useAdminRecipe,
  useCreateIngredient,
  useRecordMovement,
  useSetRecipe,
  type AdminIngredient,
  type AdminRecipeLine,
} from "./queries/inventory"
import {
  movementLabel,
  parseDelta,
  signedDelta,
  stockState,
} from "./inventory-format"

type Tab = "ingredients" | "recipes" | "movements"

export function InventoryLive() {
  const [tab, setTab] = React.useState<Tab>("ingredients")
  const [adding, setAdding] = React.useState(false)
  const stock = useAdminIngredients()
  const lowStockCount = (stock.data ?? []).filter((item) => item.lowStock).length

  return (
    <div>
      <PageHeader
        title="Inventory"
        subtitle="Stock, movements and recipes for the kitchen."
        actions={
          tab === "ingredients" ? (
            <Button className="rounded-xl" onClick={() => setAdding(true)}>
              Add ingredient
            </Button>
          ) : undefined
        }
      />

      {lowStockCount > 0 && (
        <div className="mb-4 flex flex-col gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-destructive">
              {lowStockCount} ingredient{lowStockCount === 1 ? "" : "s"} at or below
              reorder level
            </p>
            <p className="text-xs text-muted-foreground">
              Review stock and record waste or receipts.
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-8 rounded-lg text-xs"
            onClick={() => setTab("ingredients")}
          >
            Review
          </Button>
        </div>
      )}

      <div className="mb-4 flex gap-1.5">
        {(
          [
            ["ingredients", "Ingredients"],
            ["recipes", "Recipes"],
            ["movements", "Movements"],
          ] as Array<[Tab, string]>
        ).map(([id, label]) => (
          <Button
            key={id}
            size="sm"
            variant={tab === id ? "default" : "outline"}
            className="h-8 rounded-lg text-xs"
            onClick={() => setTab(id)}
          >
            {label}
          </Button>
        ))}
      </div>

      {tab === "ingredients" && <IngredientsTab />}
      {tab === "recipes" && <RecipesTab />}
      {tab === "movements" && <MovementsTab />}

      <AddIngredientDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  )
}

function IngredientsTab() {
  const query = useAdminIngredients()
  const [lowOnly, setLowOnly] = React.useState(false)
  const [moving, setMoving] = React.useState<{
    ingredient: AdminIngredient
    type: "receipt" | "waste" | "adjustment" | "returned"
  } | null>(null)

  const ingredients = query.data ?? []
  const shown = lowOnly ? ingredients.filter((item) => item.lowStock) : ingredients

  if (query.isError) {
    return (
      <ErrorCard
        message={query.error instanceof Error ? query.error.message : "Could not load stock."}
        onRetry={() => void query.refetch()}
      />
    )
  }

  if (query.isPending) {
    return <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
  }

  if (ingredients.length === 0) {
    return (
      <EmptyState
        title="No ingredients yet"
        description="Add ingredients, then attach them to menu items through recipes."
      />
    )
  }

  return (
    <div className="space-y-3">
      <Button
        size="sm"
        variant={lowOnly ? "default" : "outline"}
        className="h-8 rounded-lg text-xs"
        onClick={() => setLowOnly((value) => !value)}
      >
        Low stock only ({ingredients.filter((item) => item.lowStock).length})
      </Button>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">Ingredient</th>
              <th className="px-4 py-2.5 font-medium">On hand</th>
              <th className="px-4 py-2.5 font-medium">Reorder at</th>
              <th className="px-4 py-2.5 font-medium">State</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {shown.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{item.name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">{item.sku}</p>
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {item.quantity} {item.unit}
                </td>
                <td className="px-4 py-3 tabular-nums text-muted-foreground">
                  {item.reorderLevel} {item.unit}
                </td>
                <td className="px-4 py-3">
                  <Badge
                    variant={stockState(item.quantity, item.reorderLevel) === "low" ? "destructive" : "secondary"}
                    className="text-[10px]"
                  >
                    {stockState(item.quantity, item.reorderLevel) === "low" ? "Low" : "OK"}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-lg text-xs"
                      onClick={() =>
                        setMoving({ ingredient: item, type: "waste" })
                      }
                    >
                      Waste
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-lg"
                      onClick={() =>
                        setMoving({ ingredient: item, type: "receipt" })
                      }
                    >
                      Movement
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <MovementDialog
        key={moving ? moving.ingredient.id + moving.type : "closed"}
        ingredient={moving?.ingredient ?? null}
        initialType={moving?.type ?? "receipt"}
        onClose={() => setMoving(null)}
      />
    </div>
  )
}

function RecipesTab() {
  const menu = useAdminMenu()
  const ingredients = useAdminIngredients()
  const [itemId, setItemId] = React.useState<string | null>(null)

  const items = menu.data?.flatMap((category) =>
    category.items.map((item) => ({ ...item, categoryName: category.name })),
  ) ?? []
  const activeId = itemId ?? items[0]?.id ?? null
  const recipe = useAdminRecipe(activeId)

  if (menu.isPending) {
    return <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title="No menu items"
        description="Create menu items before attaching recipes."
      />
    )
  }

  const key =
    activeId && recipe.data
      ? activeId + "|" + recipe.data.map((line) => line.ingredientId + ":" + line.quantity).join(",")
      : activeId ?? "none"

  return (
    <div className="space-y-3">
      <div className="max-w-sm">
        <label className="block text-xs font-medium" htmlFor="recipe-item">
          Menu item
        </label>
        <select
          id="recipe-item"
          value={activeId ?? ""}
          onChange={(event) => setItemId(event.target.value)}
          className="mt-1 h-9 w-full rounded-xl border border-border bg-card px-2 text-sm"
        >
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.categoryName} · {item.name}
            </option>
          ))}
        </select>
      </div>

      {recipe.isError ? (
        <ErrorCard
          message={recipe.error instanceof Error ? recipe.error.message : "Could not load the recipe."}
          onRetry={() => void recipe.refetch()}
        />
      ) : recipe.isPending || !recipe.data ? (
        <div className="h-32 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : (
        <RecipeForm
          key={key}
          itemId={activeId ?? ""}
          initial={recipe.data}
          ingredients={ingredients.data ?? []}
        />
      )}
    </div>
  )
}

function RecipeForm({
  itemId,
  initial,
  ingredients,
}: {
  itemId: string
  initial: AdminRecipeLine[]
  ingredients: AdminIngredient[]
}) {
  const save = useSetRecipe()
  const [lines, setLines] = React.useState(
    initial.map((line) => ({ ingredientId: line.ingredientId, quantity: line.quantity })),
  )

  const available = ingredients.filter(
    (ingredient) =>
      !lines.some((line) => line.ingredientId === ingredient.id),
  )

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      {lines.length === 0 && (
        <p className="text-xs text-muted-foreground">
          No recipe lines. Stock will not be deducted for this item.
        </p>
      )}

      {lines.map((line, index) => {
        const ingredient = ingredients.find((item) => item.id === line.ingredientId)
        return (
          <div key={line.ingredientId} className="flex items-end gap-2">
            <div className="flex-1">
              <p className="text-sm font-medium">{ingredient?.name ?? line.ingredientId}</p>
              <p className="text-xs text-muted-foreground">{ingredient?.unit ?? ""}</p>
            </div>
            <Input
              type="number"
              min={1}
              value={line.quantity}
              aria-label={"Quantity for " + (ingredient?.name ?? "ingredient")}
              className="w-24 rounded-xl"
              onChange={(event) => {
                const quantity = Number.parseInt(event.target.value, 10)
                setLines((current) =>
                  current.map((candidate, i) =>
                    i === index
                      ? { ...candidate, quantity: Number.isFinite(quantity) ? quantity : 1 }
                      : candidate,
                  ),
                )
              }}
            />
            <Button
              size="sm"
              variant="ghost"
              className="h-9 rounded-lg text-destructive"
              onClick={() =>
                setLines((current) => current.filter((_, i) => i !== index))
              }
            >
              Remove
            </Button>
          </div>
        )
      })}

      {available.length > 0 && (
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label className="block text-xs font-medium" htmlFor="add-ingredient">
              Add ingredient
            </label>
            <select
              id="add-ingredient"
              value=""
              onChange={(event) => {
                const ingredientId = event.target.value
                if (!ingredientId) return
                setLines((current) => [...current, { ingredientId, quantity: 1 }])
              }}
              className="mt-1 h-9 w-full rounded-xl border border-border bg-card px-2 text-sm"
            >
              <option value="">Select…</option>
              {available.map((ingredient) => (
                <option key={ingredient.id} value={ingredient.id}>
                  {ingredient.name} ({ingredient.unit})
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <Button
        className="rounded-xl"
        disabled={save.isPending}
        onClick={() =>
          save.mutate({
            itemId,
            lines: lines.filter((line) => line.quantity > 0),
          })
        }
      >
        {save.isPending ? "Saving…" : "Save recipe"}
      </Button>

      {save.isError && (
        <p className="text-xs text-destructive">
          {save.error instanceof Error ? save.error.message : "Could not save the recipe."}
        </p>
      )}
    </div>
  )
}

function MovementsTab() {
  const [type, setType] = React.useState("all")
  const query = useAdminMovements(type)

  const types = ["all", "usage", "receipt", "waste", "adjustment", "returned"]

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {types.map((option) => (
          <Button
            key={option}
            size="sm"
            variant={type === option ? "default" : "outline"}
            className="h-8 rounded-lg text-xs"
            onClick={() => setType(option)}
          >
            {option === "all" ? "All" : movementLabel(option)}
          </Button>
        ))}
      </div>

      {query.isError ? (
        <ErrorCard
          message={query.error instanceof Error ? query.error.message : "Could not load movements."}
          onRetry={() => void query.refetch()}
        />
      ) : query.isPending ? (
        <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : (query.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          title="No movements"
          description="Receipts, order usage, waste and adjustments appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Ingredient</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Change</th>
                <th className="px-4 py-2.5 font-medium">Reason</th>
                <th className="px-4 py-2.5 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {query.data?.items.map((movement) => (
                <tr key={movement.id}>
                  <td className="px-4 py-3">{movement.ingredient.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {movementLabel(movement.type)}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {signedDelta(movement.delta)} {movement.ingredient.unit}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {movement.reason ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
                    {movement.createdAt.slice(0, 16).replace("T", " ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function AddIngredientDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateIngredient()
  const [name, setName] = React.useState("")
  const [sku, setSku] = React.useState("")
  const [unit, setUnit] = React.useState("g")
  const [reorderLevel, setReorderLevel] = React.useState("0")
  const [quantity, setQuantity] = React.useState("0")

  const reorder = Number.parseInt(reorderLevel, 10)
  const qty = Number.parseInt(quantity, 10)
  const valid =
    name.trim() !== "" &&
    sku.trim() !== "" &&
    unit.trim() !== "" &&
    Number.isInteger(reorder) &&
    reorder >= 0 &&
    Number.isInteger(qty) &&
    qty >= 0

  function reset() {
    setName("")
    setSku("")
    setUnit("g")
    setReorderLevel("0")
    setQuantity("0")
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          reset()
          onClose()
        }
      }}
    >
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-semibold">Add ingredient</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <label className="block text-xs font-medium" htmlFor="ingredient-name">
            Name
          </label>
          <Input
            id="ingredient-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="rounded-xl"
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium" htmlFor="ingredient-sku">
                SKU
              </label>
              <Input
                id="ingredient-sku"
                value={sku}
                onChange={(event) => setSku(event.target.value)}
                className="mt-1 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium" htmlFor="ingredient-unit">
                Unit
              </label>
              <Input
                id="ingredient-unit"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
                className="mt-1 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium" htmlFor="ingredient-reorder">
                Reorder at
              </label>
              <Input
                id="ingredient-reorder"
                type="number"
                min={0}
                value={reorderLevel}
                onChange={(event) => setReorderLevel(event.target.value)}
                className="mt-1 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium" htmlFor="ingredient-qty">
                On hand
              </label>
              <Input
                id="ingredient-qty"
                type="number"
                min={0}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                className="mt-1 rounded-xl"
              />
            </div>
          </div>

          {create.isError && (
            <p className="text-xs text-destructive">
              {create.error instanceof Error ? create.error.message : "Could not save."}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="rounded-xl"
            disabled={create.isPending || !valid}
            onClick={() =>
              create.mutate(
                {
                  name: name.trim(),
                  sku: sku.trim(),
                  unit: unit.trim(),
                  reorderLevel: reorder,
                  quantity: qty,
                },
                {
                  onSuccess: () => {
                    reset()
                    onClose()
                  },
                },
              )
            }
          >
            {create.isPending ? "Saving…" : "Add ingredient"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function MovementDialog({
  ingredient,
  initialType,
  onClose,
}: {
  ingredient: AdminIngredient | null
  initialType: "receipt" | "waste" | "adjustment" | "returned"
  onClose: () => void
}) {
  const record = useRecordMovement()
  const [type, setType] = React.useState<
    "receipt" | "waste" | "adjustment" | "returned"
  >(initialType)
  const [delta, setDelta] = React.useState("")
  const [reason, setReason] = React.useState("")

  const parsed = parseDelta(delta)

  return (
    <Dialog
      open={ingredient !== null}
      onOpenChange={(next) => {
        if (!next) {
          setDelta("")
          setReason("")
          setType(initialType)
          onClose()
        }
      }}
    >
      <DialogContent className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-semibold">
            Record movement
          </DialogTitle>
        </DialogHeader>

        <p className="text-xs text-muted-foreground">
          {ingredient?.name} · {ingredient?.quantity} {ingredient?.unit} on hand
        </p>

        <div className="space-y-3">
          <label className="block text-xs font-medium" htmlFor="movement-type">
            Type
          </label>
          <select
            id="movement-type"
            value={type}
            onChange={(event) =>
              setType(event.target.value as "receipt" | "waste" | "adjustment" | "returned")
            }
            className="h-9 w-full rounded-xl border border-border bg-card px-2 text-sm"
          >
            <option value="receipt">Receipt</option>
            <option value="waste">Waste</option>
            <option value="adjustment">Adjustment</option>
            <option value="returned">Returned</option>
          </select>

          <label className="block text-xs font-medium" htmlFor="movement-delta">
            Quantity change (+/-)
          </label>
          <Input
            id="movement-delta"
            value={delta}
            onChange={(event) => setDelta(event.target.value)}
            placeholder="-50"
            inputMode="numeric"
            className="rounded-xl"
          />

          <label className="block text-xs font-medium" htmlFor="movement-reason">
            Reason (optional)
          </label>
          <Input
            id="movement-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="rounded-xl"
          />

          {record.isError && (
            <p className="text-xs text-destructive">
              {record.error instanceof Error ? record.error.message : "Could not record."}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="rounded-xl"
            disabled={record.isPending || parsed === null || !ingredient}
            onClick={() => {
              if (!ingredient || parsed === null) return
              record.mutate(
                {
                  ingredientId: ingredient.id,
                  type,
                  delta: parsed,
                  ...(reason.trim() ? { reason: reason.trim() } : {}),
                },
                {
                  onSuccess: () => {
                    setDelta("")
                    setReason("")
                    onClose()
                  },
                },
              )
            }}
          >
            {record.isPending ? "Saving…" : "Record"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
      <p className="text-sm text-destructive">{message}</p>
      <Button variant="outline" className="rounded-xl" onClick={onRetry}>
        Retry
      </Button>
    </div>
  )
}
