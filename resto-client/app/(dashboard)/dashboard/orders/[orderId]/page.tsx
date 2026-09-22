/**
 * Order detail — deep link page.
 *
 * Renders the orders list underneath with the requested order pre-opened
 * in the slide-over. Used by external links (kitchen display → ticket
 * detail, audit logs → order trace, etc.).
 */
import * as React from "react"

import { OrdersPageClient } from "./orders-page-client"

export const dynamic = "force-dynamic"

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>
}) {
  const { orderId } = await params
  return <OrdersPageClient initialOpenId={orderId} />
}
