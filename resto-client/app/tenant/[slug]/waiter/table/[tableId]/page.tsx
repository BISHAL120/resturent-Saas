import { TableLive } from "@/components/waiter/table-live"

export const dynamic = "force-dynamic"

export default async function WaiterTablePage({
  params,
}: {
  params: Promise<{ tableId: string }>
}) {
  const { tableId } = await params
  return <TableLive tableId={tableId} />
}
