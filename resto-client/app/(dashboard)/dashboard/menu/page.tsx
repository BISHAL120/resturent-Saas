/**
 * Menu — server shell.
 *
 * Renders the menu client. Server-side we don't preload anything; the
 * client fetches its own data through TanStack Query.
 */
import * as React from "react"

import { MenuClient } from "./menu-client"

export const dynamic = "force-dynamic"

export default function MenuPage() {
  return <MenuClient />
}
