"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"

export type AdminInvitation = {
  id: string
  email: string
  role: string | null
  status: string
  expiresAt: string
  createdAt: string
}

export const invitationKeys = {
  list: ["admin", "invitations"] as const,
}

export function useAdminInvitations() {
  return useQuery({
    queryKey: invitationKeys.list,
    queryFn: () => apiFetch<AdminInvitation[]>("/api/v1/admin/invitations"),
  })
}

function useInvalidateInvitations() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: invitationKeys.list })
  }
}

export function useCreateInvitation() {
  const invalidate = useInvalidateInvitations()
  return useMutation({
    mutationFn: (email: string) =>
      apiFetch("/api/v1/admin/invitations", { method: "POST", json: { email } }),
    onSuccess: invalidate,
  })
}

export function useRevokeInvitation() {
  const invalidate = useInvalidateInvitations()
  return useMutation({
    mutationFn: (invitationId: string) =>
      apiFetch("/api/v1/admin/invitations/" + invitationId, { method: "DELETE" }),
    onSuccess: invalidate,
  })
}
