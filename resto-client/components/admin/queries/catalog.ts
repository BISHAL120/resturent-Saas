"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"

export type AdminMenuItem = {
  id: string
  categoryId: string
  name: string
  description: string | null
  priceMinor: number
  station: string
  available: boolean
  featured: boolean
  soldOutUntil: string | null
  position: number
}

export type AdminMenuCategory = {
  id: string
  name: string
  slug: string
  position: number
  active: boolean
  items: AdminMenuItem[]
}

export const catalogKeys = {
  menu: ["admin", "menu"] as const,
}

export function useAdminMenu() {
  return useQuery({
    queryKey: catalogKeys.menu,
    queryFn: () => apiFetch<AdminMenuCategory[]>("/api/v1/admin/menu"),
  })
}

function useInvalidateMenu() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: catalogKeys.menu })
  }
}

export function useCreateCategory() {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: (input: { name: string }) =>
      apiFetch("/api/v1/admin/menu/categories", { method: "POST", json: input }),
    onSuccess: invalidate,
  })
}

export function useDeleteCategory() {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: (categoryId: string) =>
      apiFetch("/api/v1/admin/menu/categories/" + categoryId, {
        method: "DELETE",
      }),
    onSuccess: invalidate,
  })
}

export function useCreateItem() {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: (input: {
      categoryId: string
      name: string
      priceMinor: number
      station: string
    }) =>
      apiFetch("/api/v1/admin/menu/items", { method: "POST", json: input }),
    onSuccess: invalidate,
  })
}

export function useUpdateItem() {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: (input: {
      itemId: string
      name?: string
      priceMinor?: number
      station?: string
      categoryId?: string
      featured?: boolean
    }) =>
      apiFetch("/api/v1/admin/menu/items/" + input.itemId, {
        method: "PATCH",
        json: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.priceMinor !== undefined ? { priceMinor: input.priceMinor } : {}),
          ...(input.station !== undefined ? { station: input.station } : {}),
          ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
          ...(input.featured !== undefined ? { featured: input.featured } : {}),
        },
      }),
    onSuccess: invalidate,
  })
}

export function useDeleteItem() {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: (itemId: string) =>
      apiFetch("/api/v1/admin/menu/items/" + itemId, { method: "DELETE" }),
    onSuccess: invalidate,
  })
}

export function useSetItemAvailability() {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: (input: { itemId: string; available: boolean }) =>
      apiFetch("/api/v1/admin/menu/items/" + input.itemId + "/availability", {
        method: "PATCH",
        json: { available: input.available },
      }),
    onSuccess: invalidate,
  })
}
