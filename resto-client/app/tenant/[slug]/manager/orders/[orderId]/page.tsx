import { notFound } from "next/navigation"

import { OrdersView } from "@/components/manager/orders/orders-view"
import { mockOrders } from "@/lib/mock-data"

export default async function ManagerOrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>
}) {
  const { orderId } = await params
  const exists = mockOrders.some((order) => order.id === orderId)
  if (!exists) notFound()

  return <OrdersView mode="live" initialOrderId={orderId} />
}
