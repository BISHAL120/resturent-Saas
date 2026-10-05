/**
 * Menu hooks — items, modifier groups, allergens (Mock-powered for UI).
 */
"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { qkeys } from "@/lib/api/client"
import { mockMenuItems, mockCategories } from "@/lib/mock-data"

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
  /** FSSAI-style diet mark used by the waiter menu (Swiggy pattern). */
  diet: "veg" | "nonveg"
  /** Guest rating shown as a green chip on dish rows. */
  rating?: number
  prices: MenuPrice[]
  allergens: { allergen: MenuAllergen }[]
  modifierGroups: { modifierGroup: MenuModifierGroup }[]
  category: { id: string; name: string; slug: string } | null
}

export type MenuItemList = { items: MenuItem[]; nextCursor: string | null }

const MOCK_ITEMS: MenuItem[] = mockMenuItems.map((m, idx) => ({
  id: m.id,
  menuId: "menu_main",
  categoryId: m.categoryId,
  sku: `SKU-${idx + 100}`,
  name: m.name,
  description: m.description,
  imageUrl: m.imageUrl,
  basePrice: m.price,
  taxCategory: "standard",
  prepMinutes: 15,
  station: (idx % 2 === 0 ? "kitchen" : "grill") as MenuItem["station"],
  isFeatured: m.featured,
  isPopular: true,
  isSoldOut: m.status === "sold_out",
  position: idx + 1,
  visibility: "visible",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  scheduleStart: null,
  scheduleEnd: null,
  deletedAt: null,
  diet: m.diet ?? "veg",
  rating: m.rating,
  prices: [{ id: `pr_${idx}`, channel: "dine_in", amount: m.price, currency: "USD", effectiveFrom: null, effectiveTo: null }],
  allergens: m.allergens.map((code) => ({
    allergen: { id: `all_${code}`, code, name: code.toUpperCase(), iconUrl: null, severity: "medium" },
  })),
  modifierGroups: [],
  category: { id: m.categoryId, name: "Specials", slug: "specials" },
}))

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
    queryFn: async (): Promise<MenuItemList> => {
      let items = [...MOCK_ITEMS]
      if (filter.q) {
        const query = filter.q.toLowerCase()
        items = items.filter((it) => it.name.toLowerCase().includes(query))
      }
      return { items, nextCursor: null }
    },
    refetchInterval: 30_000,
  })
}

export function useMenuItem(itemId: string | null) {
  return useQuery({
    queryKey: itemId ? qkeys.menu.item(itemId) : qkeys.menu.item("none"),
    queryFn: async (): Promise<MenuItem | null> => {
      return MOCK_ITEMS.find((it) => it.id === itemId) ?? null
    },
    enabled: !!itemId,
  })
}

export function useModifierGroups() {
  return useQuery({
    queryKey: qkeys.menu.modifierGroups(),
    queryFn: async (): Promise<MenuModifierGroup[]> => [
      {
        id: "mg_1",
        name: "Meat Temperature",
        description: "How would you like your steak cooked?",
        minSelect: 1,
        maxSelect: 1,
        isRequired: true,
        repeatBehavior: "none",
        options: [
          { id: "opt_rare", name: "Rare", priceDelta: 0, isDefault: false, isAvailable: true },
          { id: "opt_medrare", name: "Medium Rare", priceDelta: 0, isDefault: true, isAvailable: true },
          { id: "opt_med", name: "Medium", priceDelta: 0, isDefault: false, isAvailable: true },
          { id: "opt_well", name: "Well Done", priceDelta: 0, isDefault: false, isAvailable: true },
        ],
      },
    ],
    staleTime: 5 * 60_000,
  })
}

export function useAllergens() {
  return useQuery({
    queryKey: qkeys.menu.allergens(),
    queryFn: async (): Promise<MenuAllergen[]> => [
      { id: "all_1", code: "gluten", name: "Gluten", iconUrl: null, severity: "high" },
      { id: "all_2", code: "dairy", name: "Dairy", iconUrl: null, severity: "medium" },
      { id: "all_3", code: "nuts", name: "Nuts", iconUrl: null, severity: "high" },
      { id: "all_4", code: "seafood", name: "Seafood", iconUrl: null, severity: "high" },
    ],
    staleTime: 60 * 60_000,
  })
}

export function useToggleAvailability() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { itemId: string; isSoldOut: boolean }) => {
      const it = MOCK_ITEMS.find((i) => i.id === vars.itemId)
      if (it) it.isSoldOut = vars.isSoldOut
      return it as MenuItem
    },
    onSuccess: (data, vars) => {
      qc.invalidateQueries({ queryKey: qkeys.menu.items() })
    },
  })
}

export function useUpdateMenuItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { itemId: string; patch: Partial<MenuItem> }) => {
      const it = MOCK_ITEMS.find((i) => i.id === vars.itemId)
      if (it) Object.assign(it, vars.patch)
      return it as MenuItem
    },
    onSuccess: (data, vars) => {
      qc.invalidateQueries({ queryKey: qkeys.menu.items() })
    },
  })
}
