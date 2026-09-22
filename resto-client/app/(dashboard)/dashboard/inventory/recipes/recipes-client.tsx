"use client"

/**
 * Recipes client — list with slide-over ingredient breakdown.
 */
import * as React from "react"

import { SlideOver } from "@/components/dashboard/slide-over"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/dashboard/empty-state"
import { Separator } from "@/components/ui/separator"
import { useRecipes, type Recipe } from "@/components/dashboard/queries/inventory"

function StatusPill({ status }: { status: string }) {
  const tone =
    status === "active"
      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200"
      : "bg-muted text-muted-foreground"
  return (
    <span
      className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium capitalize ${tone}`}
    >
      {status}
    </span>
  )
}

export function RecipesClient() {
  const recipes = useRecipes()
  const [openId, setOpenId] = React.useState<string | null>(null)
  const rows = recipes.data ?? []
  const open = rows.find((r) => r.id === openId) ?? null

  if (recipes.isLoading && rows.length === 0) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-16 rounded-2xl bg-card border border-border animate-pulse"
          />
        ))}
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No recipes yet"
        description="Add a recipe to a menu item to track ingredient cost and stock."
      />
    )
  }

  return (
    <>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {rows.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => setOpenId(r.id)}
              className="w-full text-left rounded-2xl bg-card border border-border p-4 hover:bg-muted/40 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="text-[13px] font-semibold truncate">
                  Menu item {r.menuItemId.slice(-6)}
                </div>
                <StatusPill status={r.status} />
              </div>
              <div className="text-[12px] text-muted-foreground">
                v{r.version} · {r.ingredients.length} ingredient
                {r.ingredients.length === 1 ? "" : "s"} · yield {r.yieldPortions}
              </div>
            </button>
          </li>
        ))}
      </ul>

      <SlideOver
        open={!!open}
        onOpenChange={(o) => !o && setOpenId(null)}
        title={
          open
            ? `Recipe v${open.version} · ${open.ingredients.length} ingredients`
            : "Recipe"
        }
        subtitle={open ? `Yield ${open.yieldPortions} portions` : ""}
        footer={
          open ? (
            <Button
              variant="ghost"
              className="rounded-xl"
              onClick={() => setOpenId(null)}
            >
              Close
            </Button>
          ) : null
        }
      >
        {open && <RecipeDetail recipe={open} />}
      </SlideOver>
    </>
  )
}

function RecipeDetail({ recipe }: { recipe: Recipe }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 text-[12px]">
        <div>
          <div className="text-muted-foreground">Effective from</div>
          <div>{new Date(recipe.effectiveFrom).toLocaleDateString()}</div>
        </div>
        <div>
          <div className="text-muted-foreground">Prep loss</div>
          <div>{(recipe.prepLossPct * 100).toFixed(1)}%</div>
        </div>
      </div>
      <Separator />
      <div>
        <div className="text-[13px] font-semibold tracking-tight mb-2">
          Ingredients
        </div>
        <ul className="space-y-2">
          {recipe.ingredients.map((it) => (
            <li
              key={it.id}
              className="rounded-xl border border-border p-3 text-[13px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{it.ingredient.name}</span>
                <span className="font-mono tabular-nums text-[12px] text-muted-foreground">
                  {it.quantity} {it.unit}
                </span>
              </div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                SKU {it.ingredient.sku} · base unit {it.ingredient.baseUnit}
                {it.prepLossPct > 0 && ` · ${(it.prepLossPct * 100).toFixed(1)}% loss`}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
