"use client"

/**
 * Admin menu — categories, items, prices and availability.
 */
import * as React from "react"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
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
import { formatMoney } from "@/lib/format"
import { minorToPrice, priceToMinor } from "@/lib/price-input"

import {
  useAdminMenu,
  useCreateCategory,
  useCreateItem,
  useDeleteCategory,
  useDeleteItem,
  useSetItemAvailability,
  useUpdateItem,
  type AdminMenuCategory,
  type AdminMenuItem,
} from "./queries/catalog"

export function MenuLive() {
  const query = useAdminMenu()
  const deleteCategory = useDeleteCategory()
  const deleteItem = useDeleteItem()
  const availability = useSetItemAvailability()
  const feature = useUpdateItem()

  const [categoryId, setCategoryId] = React.useState<string | null>(null)
  const [adding, setAdding] = React.useState(false)
  const [editing, setEditing] = React.useState<AdminMenuItem | null>(null)
  const [removingItem, setRemovingItem] = React.useState<AdminMenuItem | null>(null)
  const [removingCategory, setRemovingCategory] = React.useState<AdminMenuCategory | null>(null)

  const categories = query.data ?? []
  const active =
    categories.find((category) => category.id === categoryId) ?? categories[0] ?? null

  return (
    <div>
      <PageHeader
        title="Menu"
        subtitle="Categories, prices, stations and availability."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setAdding(true)}>
              Add category
            </Button>
            {active && (
              <Button className="rounded-xl" onClick={() => setEditing(emptyItem(active.id))}>
                Add item
              </Button>
            )}
          </div>
        }
      />

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error ? query.error.message : "Could not load the menu."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="h-48 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : categories.length === 0 ? (
        <EmptyState
          title="No categories yet"
          description="Create a category, then add dishes to it."
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((category) => (
              <Button
                key={category.id}
                size="sm"
                variant={category.id === active?.id ? "default" : "outline"}
                className="h-8 rounded-lg text-xs"
                onClick={() => setCategoryId(category.id)}
              >
                {category.name}
                <span className="ml-1.5 tabular-nums opacity-70">
                  {category.items.length}
                </span>
              </Button>
            ))}
            {active && (
              <Button
                size="sm"
                variant="ghost"
                className="h-8 rounded-lg text-xs text-destructive"
                onClick={() => setRemovingCategory(active)}
              >
                Delete category
              </Button>
            )}
          </div>

          {!active || active.items.length === 0 ? (
            <EmptyState
              title="No items in this category"
              description="Add the first dish to start taking orders."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-card">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Item</th>
                    <th className="px-4 py-2.5 font-medium">Station</th>
                    <th className="px-4 py-2.5 font-medium">Price</th>
                    <th className="px-4 py-2.5 font-medium">Availability</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {active.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <p className="font-medium">{item.name}</p>
                          {item.featured && (
                            <Badge variant="outline" className="text-[10px]">
                              Featured
                            </Badge>
                          )}
                        </div>
                        {item.description && (
                          <p className="text-xs text-muted-foreground">{item.description}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{item.station}</td>
                      <td className="px-4 py-3 tabular-nums">
                        {formatMoney(item.priceMinor)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={item.available ? "default" : "secondary"}
                          className="text-[10px]"
                        >
                          {item.available ? "Available" : "Sold out"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-lg"
                            disabled={availability.isPending}
                            onClick={() =>
                              availability.mutate({
                                itemId: item.id,
                                available: !item.available,
                              })
                            }
                          >
                            {item.available ? "Mark sold out" : "Mark available"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-lg"
                            disabled={feature.isPending}
                            onClick={() =>
                              feature.mutate({
                                itemId: item.id,
                                featured: !item.featured,
                              })
                            }
                          >
                            {item.featured ? "Unfeature" : "Feature"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 rounded-lg"
                            onClick={() => setEditing(item)}
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 rounded-lg text-destructive"
                            onClick={() => setRemovingItem(item)}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {(deleteCategory.isError ||
        deleteItem.isError ||
        availability.isError ||
        feature.isError) && (
        <p className="mt-3 text-xs text-destructive">
          {((deleteCategory.error ??
            deleteItem.error ??
            availability.error ??
            feature.error) as Error | null)?.message ??
            "Could not update the menu."}
        </p>
      )}

      <CategoryDialog open={adding} onClose={() => setAdding(false)} />

      <ItemDialog
        key={editing?.id ?? "closed"}
        item={editing}
        categories={categories}
        onClose={() => setEditing(null)}
      />

      <ConfirmDialog
        open={removingItem !== null}
        onOpenChange={(open) => {
          if (!open) setRemovingItem(null)
        }}
        title="Delete menu item?"
        description={
          removingItem ? "Removes " + removingItem.name + " from the menu." : undefined
        }
        confirmLabel="Delete"
        destructive
        loading={deleteItem.isPending}
        onConfirm={() => {
          if (!removingItem) return
          deleteItem.mutate(removingItem.id, { onSuccess: () => setRemovingItem(null) })
        }}
      />

      <ConfirmDialog
        open={removingCategory !== null}
        onOpenChange={(open) => {
          if (!open) setRemovingCategory(null)
        }}
        title="Delete category?"
        description={
          removingCategory
            ? "Only empty categories can be deleted. " + removingCategory.name + " has " +
              removingCategory.items.length + " item(s)."
            : undefined
        }
        confirmLabel="Delete"
        destructive
        loading={deleteCategory.isPending}
        onConfirm={() => {
          if (!removingCategory) return
          deleteCategory.mutate(removingCategory.id, {
            onSuccess: () => setRemovingCategory(null),
          })
        }}
      />
    </div>
  )
}

function emptyItem(categoryId: string): AdminMenuItem {
  return {
    id: "new",
    categoryId,
    name: "",
    description: null,
    priceMinor: 0,
    station: "Main",
    available: true,
    featured: false,
    soldOutUntil: null,
    position: 0,
  }
}

function CategoryDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateCategory()
  const [name, setName] = React.useState("")

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setName("")
          onClose()
        }
      }}
    >
      <DialogContent className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-semibold">Add category</DialogTitle>
        </DialogHeader>
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Starters"
          className="rounded-xl"
          aria-label="Category name"
        />
        {create.isError && (
          <p className="text-xs text-destructive">
            {create.error instanceof Error ? create.error.message : "Could not save."}
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="rounded-xl"
            disabled={create.isPending || name.trim() === ""}
            onClick={() =>
              create.mutate(
                { name: name.trim() },
                {
                  onSuccess: () => {
                    setName("")
                    onClose()
                  },
                },
              )
            }
          >
            {create.isPending ? "Saving…" : "Add category"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ItemDialog({
  item,
  categories,
  onClose,
}: {
  item: AdminMenuItem | null
  categories: AdminMenuCategory[]
  onClose: () => void
}) {
  const create = useCreateItem()
  const update = useUpdateItem()
  const isNew = item?.id === "new"

  const [name, setName] = React.useState(item?.name ?? "")
  const [price, setPrice] = React.useState(
    item ? minorToPrice(item.priceMinor) : "",
  )
  const [station, setStation] = React.useState(item?.station ?? "Main")
  const [categoryId, setCategoryId] = React.useState(
    item?.categoryId ?? categories[0]?.id ?? "",
  )

  const parsedPrice = priceToMinor(price)
  const pending = create.isPending || update.isPending
  const error = create.error ?? update.error

  return (
    <Dialog
      open={item !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-semibold">
            {isNew ? "Add item" : "Edit item"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <label className="block text-xs font-medium" htmlFor="item-name">
            Name
          </label>
          <Input
            id="item-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="rounded-xl"
          />

          <label className="block text-xs font-medium" htmlFor="item-price">
            Price
          </label>
          <Input
            id="item-price"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            placeholder="12.50"
            inputMode="decimal"
            className="rounded-xl"
          />

          <label className="block text-xs font-medium" htmlFor="item-station">
            Station
          </label>
          <Input
            id="item-station"
            value={station}
            onChange={(event) => setStation(event.target.value)}
            placeholder="Grill"
            className="rounded-xl"
          />

          <label className="block text-xs font-medium" htmlFor="item-category">
            Category
          </label>
          <select
            id="item-category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            className="h-9 w-full rounded-xl border border-border bg-card px-2 text-sm"
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>

          {error && (
            <p className="text-xs text-destructive">
              {error instanceof Error ? error.message : "Could not save the item."}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="rounded-xl"
            disabled={
              pending ||
              name.trim() === "" ||
              station.trim() === "" ||
              parsedPrice === null ||
              categoryId === ""
            }
            onClick={() => {
              if (!item || parsedPrice === null) return
              if (isNew) {
                create.mutate(
                  {
                    categoryId,
                    name: name.trim(),
                    priceMinor: parsedPrice,
                    station: station.trim(),
                  },
                  { onSuccess: onClose },
                )
              } else {
                update.mutate(
                  {
                    itemId: item.id,
                    name: name.trim(),
                    priceMinor: parsedPrice,
                    station: station.trim(),
                    categoryId,
                  },
                  { onSuccess: onClose },
                )
              }
            }}
          >
            {pending ? "Saving…" : isNew ? "Add item" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
