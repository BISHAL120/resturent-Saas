/**
 * Employees — server shell.
 */
import * as React from "react"

import { EmployeesClient } from "./employees-client"

export const dynamic = "force-dynamic"

export default function EmployeesPage() {
  return <EmployeesClient />
}
