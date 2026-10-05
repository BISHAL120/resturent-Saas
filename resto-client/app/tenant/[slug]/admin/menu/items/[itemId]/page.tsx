/**
 * Menu item detail — server shell.
 */
import * as React from "react"

import { MenuItemDetailClient } from "./item-detail-client"

export const dynamic = "force-dynamic"

export default async function MenuItemPage({
  params,
}: {
  params: Promise<{ itemId: string }>
}) {
  const { itemId } = await params
  return <MenuItemDetailClient itemId={itemId} />
}
