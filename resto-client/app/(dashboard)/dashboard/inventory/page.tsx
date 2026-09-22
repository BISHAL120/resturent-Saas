/**
 * Inventory — server shell.
 *
 * Renders the page header + delegates to the client component. The client
 * owns the tab state and the polling for each tab.
 */
import * as React from "react"

import { PageHeader } from "@/components/dashboard/page-header"

import { InventoryClient } from "./inventory-client"

export const dynamic = "force-dynamic"

export default function InventoryPage() {
  return (
    <>
      <PageHeader
        title="Inventory"
        subtitle="Ingredients, stock movements, suppliers, purchase orders."
      />
      <InventoryClient />
    </>
  )
}
