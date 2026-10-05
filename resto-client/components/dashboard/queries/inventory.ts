/**
 * Inventory hooks — ingredients, recipes, suppliers, purchase orders (Mock-powered for UI).
 */
"use client"

import { useQuery } from "@tanstack/react-query"
import { qkeys } from "@/lib/api/client"
import { mockIngredients } from "@/lib/mock-data"

export type Ingredient = {
  id: string
  branchId: string
  sku: string
  name: string
  category: string | null
  baseUnit: string
  purchaseUnit: string | null
  conversionFactor: number
  reorderLevel: number
  reorderQty: number
  lastCostPerBase: number
  storageLocation: string | null
  shelfLifeDays: number | null
  status: string
  _count?: { stockMovements: number }
}

const INGREDIENTS: Ingredient[] = mockIngredients.map((ing) => ({
  id: ing.id,
  branchId: "branch-main",
  sku: ing.sku,
  name: ing.name,
  category: ing.category,
  baseUnit: ing.baseUnit,
  purchaseUnit: ing.baseUnit,
  conversionFactor: 1,
  reorderLevel: ing.reorderLevel,
  reorderQty: 50,
  lastCostPerBase: 1200,
  storageLocation: "Dry Storage / Walk-in",
  shelfLifeDays: 14,
  status: "active",
  _count: { stockMovements: 12 },
}))

export function useIngredients(filter: { branchId?: string; category?: string } = {}) {
  return useQuery({
    queryKey: qkeys.inventory.ingredients(filter),
    queryFn: async (): Promise<Ingredient[]> => {
      let items = [...INGREDIENTS]
      if (filter.category) {
        items = items.filter((i) => i.category === filter.category)
      }
      return items
    },
    enabled: true,
    refetchInterval: 60_000,
  })
}

export type Recipe = {
  id: string
  menuItemId: string
  version: number
  yieldPortions: number
  prepLossPct: number
  effectiveFrom: string
  effectiveTo: string | null
  status: string
  ingredients: Array<{
    id: string
    ingredientId: string
    quantity: number
    unit: string
    prepLossPct: number
    ingredient: Ingredient
  }>
}

export function useRecipes() {
  return useQuery({
    queryKey: qkeys.inventory.recipes(),
    queryFn: async (): Promise<Recipe[]> => [
      {
        id: "rec_1",
        menuItemId: "menu_1",
        version: 1,
        yieldPortions: 4,
        prepLossPct: 5,
        effectiveFrom: new Date().toISOString(),
        effectiveTo: null,
        status: "active",
        ingredients: [
          {
            id: "ri_1",
            ingredientId: INGREDIENTS[0].id,
            quantity: 30,
            unit: "g",
            prepLossPct: 0,
            ingredient: INGREDIENTS[0],
          },
        ],
      },
    ],
  })
}

export type Supplier = {
  id: string
  name: string
  contactName: string | null
  phone: string | null
  email: string | null
  address: string | null
  leadTimeDays: number | null
  paymentTerms: string | null
  status: string
}

export function useSuppliers() {
  return useQuery({
    queryKey: qkeys.inventory.suppliers(),
    queryFn: async (): Promise<Supplier[]> => [
      {
        id: "sup_1",
        name: "Artisan Gourmet Imports",
        contactName: "Jean-Luc Moreau",
        phone: "+1 (415) 555-0199",
        email: "orders@artisangourmet.com",
        address: "742 Warehouse Way, Oakland, CA",
        leadTimeDays: 2,
        paymentTerms: "Net 30",
        status: "active",
      },
      {
        id: "sup_2",
        name: "Pacific Coast Seafood Co.",
        contactName: "Captain Dave",
        phone: "+1 (415) 555-0144",
        email: "catch@pacificcoast.com",
        address: "Pier 45, San Francisco, CA",
        leadTimeDays: 1,
        paymentTerms: "Net 15",
        status: "active",
      },
    ],
    staleTime: 5 * 60 * 1000,
  })
}

export type PurchaseOrder = {
  id: string
  branchId: string
  supplierId: string
  poNumber: string
  status: string
  totalAmount: number
  currency: string
  expectedAt: string | null
  receivedAt: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export function usePurchaseOrders(filter: { branchId?: string; status?: string } = {}) {
  return useQuery({
    queryKey: qkeys.inventory.purchaseOrders({
      branchId: filter.branchId,
      status: filter.status,
    }),
    queryFn: async (): Promise<PurchaseOrder[]> => [
      {
        id: "po_101",
        branchId: "branch-main",
        supplierId: "sup_1",
        poNumber: "PO-2026-004",
        status: "delivered",
        totalAmount: 185000,
        currency: "USD",
        expectedAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
        receivedAt: new Date(Date.now() - 18 * 3600 * 1000).toISOString(),
        notes: "Weekly truffle and imported dairy shipment",
        createdAt: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    enabled: true,
    refetchInterval: 30_000,
  })
}
