import { ManagerOrderDetail } from "@/components/manager/orders/order-detail-live"

export const dynamic = "force-dynamic"

export default async function ManagerOrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>
}) {
  const { orderId } = await params
  return <ManagerOrderDetail orderId={orderId} />
}
