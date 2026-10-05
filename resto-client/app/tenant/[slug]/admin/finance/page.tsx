/**
 * Finance — server shell.
 */
import * as React from "react"

import { PageHeader } from "@/components/dashboard/page-header"

import { FinanceClient } from "./finance-client"

export const dynamic = "force-dynamic"

export default function FinancePage() {
  return (
    <>
      <PageHeader
        title="Finance"
        subtitle="Sales summary, cash drawers, expenses, refunds."
      />
      <FinanceClient />
    </>
  )
}
