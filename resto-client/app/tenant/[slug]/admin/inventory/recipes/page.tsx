/**
 * Recipes — server shell.
 */
import * as React from "react"

import { PageHeader } from "@/components/dashboard/page-header"

import { RecipesClient } from "./recipes-client"

export const dynamic = "force-dynamic"

export default function RecipesPage() {
  return (
    <>
      <PageHeader
        title="Recipes"
        subtitle="Menu item recipes and ingredient breakdowns."
      />
      <RecipesClient />
    </>
  )
}
