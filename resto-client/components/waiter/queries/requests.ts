"use client"

/**
 * Waiter request views — thin wrappers over the shared mock
 * service-request store (`components/dashboard/queries/service-requests.ts`)
 * so the floor, the workspace and the requests page all read one source.
 */
import * as React from "react"

import { useServiceRequests } from "@/components/dashboard/queries/service-requests"

export { useUpdateServiceRequest } from "@/components/dashboard/queries/service-requests"

/** Requests that still need staff attention (not completed/cancelled). */
export function useOpenRequests() {
  const query = useServiceRequests({ limit: 100 })
  const items = React.useMemo(
    () =>
      (query.data?.items ?? []).filter(
        (r) => r.status !== "completed" && r.status !== "cancelled",
      ),
    [query.data],
  )
  return { ...query, items }
}

/** Unacknowledged requests (status "new") — drives badges and KPIs. */
export function useNewRequestCount(): number {
  const query = useServiceRequests({ limit: 100 })
  return (query.data?.items ?? []).filter((r) => r.status === "new").length
}
