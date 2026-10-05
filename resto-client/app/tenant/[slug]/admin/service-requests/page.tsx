/**
 * Service Requests — server shell.
 */
import * as React from "react"

import { PageHeader } from "@/components/dashboard/page-header"

import { ServiceRequestsClient } from "./service-requests-client"

export const dynamic = "force-dynamic"

export default function ServiceRequestsPage() {
  return (
    <>
      <PageHeader
        title="Service Requests"
        subtitle="Water, bill, help — auto-refreshes every 5 seconds."
      />
      <ServiceRequestsClient />
    </>
  )
}
