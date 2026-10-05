/**
 * Customers — server shell.
 */
import * as React from "react"

import { CustomersClient } from "./customers-client"

export const dynamic = "force-dynamic"

export default function CustomersPage() {
  return <CustomersClient />
}
