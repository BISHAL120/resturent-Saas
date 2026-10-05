/**
 * Orders list — server shell.
 *
 * Renders the page header and delegates to `<OrdersClient />` for the
 * live-polling table + slide-over detail.
 */
import * as React from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"

import { OrdersClient } from "./orders-client"

export const dynamic = "force-dynamic"

export default function OrdersPage() {
  return (
    <>
      <PageHeader
        title="Orders"
        subtitle="All orders across channels — refreshes every 5 seconds."
        actions={
          <Button className="rounded-xl" disabled>
            + New order
          </Button>
        }
      />
      <OrdersClient />
    </>
  )
}
