"use client"

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"

export type AdminReview = {
  id: string
  rating: number
  text: string | null
  status: "visible" | "hidden"
  createdAt: string
  orderReference: string
  customerName: string | null
  visitorId: string | null
}

export const reviewKeys = {
  list: (status: string) => ["admin", "reviews", status] as const,
}

export function useAdminReviews(status: "visible" | "hidden" | "all") {
  return useInfiniteQuery({
    queryKey: reviewKeys.list(status),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "25" })
      if (status !== "all") params.set("status", status)
      if (pageParam) params.set("cursor", pageParam)
      return apiFetch<{ items: AdminReview[]; nextCursor: string | null }>(
        "/api/v1/admin/reviews?" + params.toString(),
      )
    },
    getNextPageParam: (last) => last.nextCursor,
  })
}

export function useModerateReview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { reviewId: string; status: "visible" | "hidden" }) =>
      apiFetch("/api/v1/admin/reviews/" + input.reviewId, {
        method: "PATCH",
        json: { status: input.status },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "reviews"] })
    },
  })
}
