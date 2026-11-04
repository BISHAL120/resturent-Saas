import { OrderDetailLive } from "@/components/admin/order-detail-live"

export const dynamic = "force-dynamic"

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>
}) {
  const { orderId } = await params
  return <OrderDetailLive orderId={orderId} />
}
