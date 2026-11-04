"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"

export type AdminTable = {
  id: string
  label: string
  zone: string
  seats: number
  status: "free" | "occupied" | "reserved" | "cleaning"
  position: number
  session: { id: string } | null
}

export const tableKeys = {
  list: ["admin", "tables"] as const,
}

export function useAdminTables() {
  return useQuery({
    queryKey: tableKeys.list,
    queryFn: () => apiFetch<AdminTable[]>("/api/v1/admin/tables"),
  })
}

function useInvalidateTables() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: tableKeys.list })
  }
}

export function useCreateTable() {
  const invalidate = useInvalidateTables()
  return useMutation({
    mutationFn: (input: { label: string; zone: string; seats: number }) =>
      apiFetch("/api/v1/admin/tables", { method: "POST", json: input }),
    onSuccess: invalidate,
  })
}

export function useUpdateTable() {
  const invalidate = useInvalidateTables()
  return useMutation({
    mutationFn: (input: {
      tableId: string
      label?: string
      zone?: string
      seats?: number
    }) =>
      apiFetch("/api/v1/admin/tables/" + input.tableId, {
        method: "PATCH",
        json: {
          ...(input.label !== undefined ? { label: input.label } : {}),
          ...(input.zone !== undefined ? { zone: input.zone } : {}),
          ...(input.seats !== undefined ? { seats: input.seats } : {}),
        },
      }),
    onSuccess: invalidate,
  })
}

export function useDeleteTable() {
  const invalidate = useInvalidateTables()
  return useMutation({
    mutationFn: (tableId: string) =>
      apiFetch("/api/v1/admin/tables/" + tableId, { method: "DELETE" }),
    onSuccess: invalidate,
  })
}
