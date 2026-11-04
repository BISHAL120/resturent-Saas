"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"

export type AdminIngredient = {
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
  updatedAt: string
}

export type AdminMovement = {
  id: string
  ingredientId: string
  delta: number
  type: string
  reason: string | null
  orderId: string | null
  createdAt: string
  ingredient: { name: string; unit: string }
}

export type AdminRecipeLine = {
  id: string
  ingredientId: string
  ingredientName: string
  unit: string
  quantity: number
}

export const inventoryKeys = {
  ingredients: ["admin", "inventory", "ingredients"] as const,
  movements: (type: string) => ["admin", "inventory", "movements", type] as const,
  recipe: (itemId: string) => ["admin", "inventory", "recipe", itemId] as const,
}

export function useAdminIngredients() {
  return useQuery({
    queryKey: inventoryKeys.ingredients,
    queryFn: () => apiFetch<AdminIngredient[]>("/api/v1/admin/inventory/ingredients"),
  })
}

function useInvalidateInventory() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "inventory"] })
  }
}

export function useCreateIngredient() {
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: (input: {
      name: string
      sku: string
      unit: string
      reorderLevel: number
      quantity: number
    }) =>
      apiFetch("/api/v1/admin/inventory/ingredients", {
        method: "POST",
        json: input,
      }),
    onSuccess: invalidate,
  })
}

export function useUpdateIngredient() {
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: (input: {
      ingredientId: string
      reorderLevel?: number
      active?: boolean
    }) =>
      apiFetch("/api/v1/admin/inventory/ingredients/" + input.ingredientId, {
        method: "PATCH",
        json: {
          ...(input.reorderLevel !== undefined
            ? { reorderLevel: input.reorderLevel }
            : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
        },
      }),
    onSuccess: invalidate,
  })
}

export function useRecordMovement() {
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: (input: {
      ingredientId: string
      type: "receipt" | "waste" | "adjustment" | "returned"
      delta: number
      reason?: string
    }) =>
      apiFetch(
        "/api/v1/admin/inventory/ingredients/" + input.ingredientId + "/movements",
        {
          method: "POST",
          json: {
            type: input.type,
            delta: input.delta,
            ...(input.reason ? { reason: input.reason } : {}),
          },
        },
      ),
    onSuccess: invalidate,
  })
}

export function useAdminMovements(type = "all") {
  const params = new URLSearchParams({ limit: "50" })
  if (type !== "all") params.set("type", type)
  return useQuery({
    queryKey: inventoryKeys.movements(type),
    queryFn: () =>
      apiFetch<{ items: AdminMovement[]; nextCursor: string | null }>(
        "/api/v1/admin/inventory/movements?" + params.toString(),
      ),
  })
}

export function useAdminRecipe(itemId: string | null) {
  return useQuery({
    queryKey: inventoryKeys.recipe(itemId ?? "none"),
    queryFn: () =>
      apiFetch<AdminRecipeLine[]>("/api/v1/admin/menu/items/" + itemId + "/recipe"),
    enabled: Boolean(itemId),
  })
}

export function useSetRecipe() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      itemId: string
      lines: Array<{ ingredientId: string; quantity: number }>
    }) =>
      apiFetch("/api/v1/admin/menu/items/" + input.itemId + "/recipe", {
        method: "PUT",
        json: { lines: input.lines },
      }),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: inventoryKeys.recipe(variables.itemId),
      })
    },
  })
}
