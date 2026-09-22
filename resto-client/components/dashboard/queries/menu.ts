/**
 * Menu hooks — items, modifier groups, allergens.
 *
 * Menu items can be filtered by category / featured / popular; the
 * /api/menu/items endpoint is paginated via `nextCursor`.
 */
"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { api, qkeys } from "@/lib/api/client"

export type MenuPrice = {
  id: string
  channel: string
  amount: number
  currency: string
  effectiveFrom: string | null
  effectiveTo: string | null
}

export type MenuAllergen = {
  id: string
  code: string
  name: string
  iconUrl: string | null
  severity: string
}

export type MenuModifierOption = {
  id: string
  name: string
  priceDelta: number
  isDefault: boolean
  isAvailable: boolean
}

export type MenuModifierGroup = {
  id: string
  name: string
  description: string | null
  minSelect: number
  maxSelect: number
  isRequired: boolean
  repeatBehavior: string
  options: MenuModifierOption[]
}

export type MenuItem = {
  id: string
  menuId: string
  categoryId: string
  sku: string
  name: string
  description: string | null
  imageUrl: string | null
  basePrice: number
  taxCategory: string
  prepMinutes: number
  station: "kitchen" | "bar" | "grill" | "dessert" | "cold"
  isFeatured: boolean
  isPopular: boolean
  isSoldOut: boolean
  position: number
  visibility: "visible" | "hidden" | "scheduled"
  createdAt: string
  updatedAt: string
  scheduleStart: string | null
  scheduleEnd: string | null
  deletedAt: string | null
  prices: MenuPrice[]
  allergens: { allergen: MenuAllergen }[]
  modifierGroups: { modifierGroup: MenuModifierGroup }[]
  category: { id: string; name: string; slug: string } | null
}

export type MenuItemList = { items: MenuItem[]; nextCursor: string | null }

export function useMenuItems(filter: {
  categoryId?: string
  menuId?: string
  branchId?: string
  visibility?: string
  isFeatured?: boolean
  isPopular?: boolean
  includeSoldOut?: boolean
  q?: string
  limit?: number
} = {}) {
  return useQuery({
    queryKey: qkeys.menu.items(filter),
    queryFn: () =>
      api.get<MenuItemList>("/api/menu/items", {
        query: {
          categoryId: filter.categoryId,
          menuId: filter.menuId,
          branchId: filter.branchId,
          visibility: filter.visibility,
          isFeatured: filter.isFeatured,
          isPopular: filter.isPopular,
          includeSoldOut: filter.includeSoldOut ?? true,
          q: filter.q,
          limit: filter.limit ?? 50,
        },
      }),
    refetchInterval: 30_000,
  })
}

export function useMenuItem(itemId: string | null) {
  return useQuery({
    queryKey: itemId ? qkeys.menu.item(itemId) : qkeys.menu.item("none"),
    queryFn: () => api.get<MenuItem>(`/api/menu/items/${itemId}`),
    enabled: !!itemId,
    refetchInterval: 30_000,
  })
}

export function useModifierGroups() {
  return useQuery({
    queryKey: qkeys.menu.modifierGroups(),
    queryFn: () => api.get<MenuModifierGroup[]>("/api/menu/modifier-groups"),
    staleTime: 5 * 60_000,
  })
}

export function useAllergens() {
  return useQuery({
    queryKey: qkeys.menu.allergens(),
    queryFn: () => api.get<MenuAllergen[]>("/api/menu/allergens"),
    staleTime: 60 * 60_000,
  })
}

/**
 * Toggle the `isSoldOut` flag on a menu item. Used by the menu list's
 * availability switch and by the item detail page. The dedicated
 * `/availability` subroute is preferred over a full PATCH when only
 * availability changes — it's a smaller payload and the route exists
 * for exactly that case.
 */
export function useToggleAvailability() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { itemId: string; isSoldOut: boolean }) => {
      return api.patch<MenuItem>(
        `/api/menu/items/${vars.itemId}/availability`,
        { isSoldOut: vars.isSoldOut },
      )
    },
    onSuccess: (data, vars) => {
      qc.setQueryData(qkeys.menu.item(vars.itemId), data)
      qc.invalidateQueries({ queryKey: qkeys.menu.items() })
    },
  })
}

/**
 * Update menu item fields (name, description, price, visibility, …).
 * Used by the item detail edit form.
 */
export function useUpdateMenuItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: {
      itemId: string
      patch: Partial<
        Pick<
          MenuItem,
          | "name"
          | "description"
          | "imageUrl"
          | "taxCategory"
          | "prepMinutes"
          | "station"
          | "isFeatured"
          | "isPopular"
          | "isSoldOut"
          | "position"
          | "visibility"
        >
      >
    }) => {
      return api.patch<MenuItem>(`/api/menu/items/${vars.itemId}`, vars.patch)
    },
    onSuccess: (data, vars) => {
      qc.setQueryData(qkeys.menu.item(vars.itemId), data)
      qc.invalidateQueries({ queryKey: qkeys.menu.items() })
    },
  })
}
