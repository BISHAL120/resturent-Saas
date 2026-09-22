/**
 * Tables — floor plan placeholder.
 *
 * The `/api/tables` list endpoint and `/api/floors` list endpoint are
 * not yet implemented (only `[tableId]` and `[floorId]` singleton
 * endpoints exist). Building a floor-plan UI without a real list would
 * be misleading, so this page surfaces what's blocked instead.
 *
 * When those list endpoints ship, swap this for the real client.
 */
import * as React from "react"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"

export const dynamic = "force-dynamic"

export default function TablesPage() {
  return (
    <>
      <PageHeader
        title="Tables"
        subtitle="Floor plan · table status · open sessions."
      />
      <EmptyState
        title="Floor plan coming next milestone"
        description={
          <>
            A clickable floor plan requires the{" "}
            <code className="font-mono text-[12px] bg-muted px-1 py-0.5 rounded">
              /api/tables
            </code>{" "}
            and{" "}
            <code className="font-mono text-[12px] bg-muted px-1 py-0.5 rounded">
              /api/floors
            </code>{" "}
            list endpoints — tracking per-table sessions needs the matching
            API. Open a table detail directly via{" "}
            <code className="font-mono text-[12px] bg-muted px-1 py-0.5 rounded">
              /api/tables/[tableId]
            </code>{" "}
            today.
          </>
        }
        action={
          <Button asChild className="rounded-xl">
            <a href="/dashboard/orders">Manage orders instead →</a>
          </Button>
        }
      />
    </>
  )
}
