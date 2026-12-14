"use client"

/**
 * Admin reviews — moderate guest ratings without leaving the panel.
 */
import * as React from "react"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { extractErrorMessage } from "@/lib/api/client"

import { useAdminReviews, useModerateReview } from "./queries/reviews"

const FILTERS = [
  { key: "all", label: "All" },
  { key: "visible", label: "Visible" },
  { key: "hidden", label: "Hidden" },
] as const

export function ReviewsLive() {
  const [filter, setFilter] = React.useState<"all" | "visible" | "hidden">("all")
  const query = useAdminReviews(filter)
  const moderate = useModerateReview()
  const reviews = query.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <div>
      <PageHeader
        title="Reviews"
        subtitle="Guest ratings. Hide anything that should not appear on the storefront."
      />

      <div className="mb-4 flex gap-2">
        {FILTERS.map((option) => (
          <Button
            key={option.key}
            size="sm"
            variant={filter === option.key ? "default" : "outline"}
            className="h-8 rounded-lg text-xs"
            onClick={() => setFilter(option.key)}
          >
            {option.label}
          </Button>
        ))}
      </div>

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">{extractErrorMessage(query.error)}</p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : reviews.length === 0 ? (
        <EmptyState
          title="No reviews yet"
          description="Completed orders can leave a rating from the tracking page."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Order</th>
                <th className="px-4 py-2.5 font-medium">Guest</th>
                <th className="px-4 py-2.5 font-medium">Rating</th>
                <th className="px-4 py-2.5 font-medium">Review</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {reviews.map((review) => (
                <tr key={review.id} className="align-top">
                  <td className="px-4 py-3 font-mono text-xs">
                    {review.orderReference}
                    <p className="mt-1 text-[11px] font-sans text-muted-foreground">
                      {review.createdAt.slice(0, 10)}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {review.customerName ?? "Guest"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-amber-600">
                    {"★".repeat(review.rating)}
                    <span className="text-muted-foreground">
                      {"★".repeat(Math.max(0, 5 - review.rating))}
                    </span>
                  </td>
                  <td className="max-w-sm px-4 py-3 text-muted-foreground">
                    {review.text ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={review.status === "visible" ? "secondary" : "outline"}>
                      {review.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-lg"
                      disabled={moderate.isPending}
                      onClick={() =>
                        moderate.mutate({
                          reviewId: review.id,
                          status: review.status === "visible" ? "hidden" : "visible",
                        })
                      }
                    >
                      {review.status === "visible" ? "Hide" : "Unhide"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {query.hasNextPage && (
            <div className="border-t border-border p-3 text-center">
              <Button
                variant="outline"
                className="rounded-xl"
                disabled={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
              >
                {query.isFetchingNextPage ? "Loading…" : "Load more"}
              </Button>
            </div>
          )}
        </div>
      )}

      {moderate.isError && (
        <p className="mt-3 text-sm text-destructive">{extractErrorMessage(moderate.error)}</p>
      )}
    </div>
  )
}
