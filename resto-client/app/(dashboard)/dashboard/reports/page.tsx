/**
 * Reports — placeholder.
 *
 * Reports will compose data from `/api/finance/sales`, `/api/orders`,
 * `/api/finance/refunds`, `/api/menu/items`, etc. into saved views
 * (daily summary, hourly heatmap, top items, void analysis). The
 * backend `/api/reports` endpoint isn't shipped yet, so this page
 * surfaces the gap and links to the surfaces that already work.
 */
import * as React from "react"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"

export const dynamic = "force-dynamic"

export default function ReportsPage() {
  return (
    <>
      <PageHeader
        title="Reports"
        subtitle="Saved views, comparison, and exports."
      />
      <EmptyState
        title="Reports engine coming next milestone"
        description={
          <>
            The composable <code className="font-mono text-[12px] bg-muted px-1 py-0.5 rounded">/api/reports</code>{" "}
            endpoint isn't shipped yet. In the meantime, run the day from{" "}
            <a className="underline" href="/dashboard">Overview</a>,{" "}
            <a className="underline" href="/dashboard/finance">Finance</a>, and{" "}
            <a className="underline" href="/dashboard/orders">Orders</a>.
          </>
        }
        action={
          <Button asChild variant="outline" className="rounded-xl">
            <a href="/dashboard/finance">Open finance →</a>
          </Button>
        }
      />
    </>
  )
}
