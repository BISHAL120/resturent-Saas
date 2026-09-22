"use client"

/**
 * Client wrapper for the order detail deep link.
 *
 * Renders the regular orders list page header + table, with the requested
 * order pre-opened in the slide-over.
 */
import * as React from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"

import { OrdersClient } from "../orders-client"

export function OrdersPageClient({ initialOpenId }: { initialOpenId: string }) {
  // Mount the list with the requested order pre-opened in the slide-over.
  // The detail endpoint is fetched directly via `useOrderDetail`, so the
  // slide-over renders even when the order hasn't yet appeared in the
  // paginated list (e.g. for old/cancelled orders outside the default
  // 100-row limit).
  return (
    <>
      <PageHeader
        title="Orders"
        subtitle={`Focus on order ${initialOpenId.slice(-6)} — refreshes every 5s.`}
        actions={
          <Button asChild variant="ghost" className="rounded-xl">
            <a href="/dashboard/orders">← All orders</a>
          </Button>
        }
      />
      <OrdersClient initialOpenId={initialOpenId} />
    </>
  )
}
