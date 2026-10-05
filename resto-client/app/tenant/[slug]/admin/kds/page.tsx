/**
 * KDS — server shell. Tickets are polled by the client every 5s.
 */
import * as React from "react"

import { PageHeader } from "@/components/dashboard/page-header"

import { KdsClient } from "./kds-client"

export const dynamic = "force-dynamic"

export default function KdsPage() {
  return (
    <>
      <PageHeader
        title="Kitchen Display"
        subtitle="Live ticket wall · auto-refreshes every 5 seconds."
      />
      <KdsClient />
    </>
  )
}
