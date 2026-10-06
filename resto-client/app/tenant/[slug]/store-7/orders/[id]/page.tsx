import { OrderTrackView } from "@/components/store-front-variants/store-7/orders/order-track-view"

export const dynamic = "force-dynamic"

export default async function StoreSevenOrderTrackPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <OrderTrackView orderId={id} />
}
