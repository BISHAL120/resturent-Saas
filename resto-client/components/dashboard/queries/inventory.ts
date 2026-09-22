/**
 * Inventory hooks — ingredients, recipes, suppliers, purchase orders.
 */
"use client"

import { useQuery } from "@tanstack/react-query"

import { api, qkeys } from "@/lib/api/client"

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

export function useIngredients(filter: { branchId?: string; category?: string } = {}) {
  return useQuery({
    queryKey: qkeys.inventory.ingredients(filter),
    queryFn: () =>
      api.get<Ingredient[]>("/api/ingredients", {
        query: { branchId: filter.branchId, category: filter.category },
      }),
    enabled: !!filter.branchId,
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
    queryFn: () => api.get<Recipe[]>("/api/recipes"),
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
    queryFn: () => api.get<Supplier[]>("/api/suppliers"),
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
    queryFn: () =>
      api.get<PurchaseOrder[]>("/api/purchase-orders", {
        query: { branchId: filter.branchId, status: filter.status },
      }),
    enabled: !!filter.branchId,
    refetchInterval: 30_000,
  })
}
