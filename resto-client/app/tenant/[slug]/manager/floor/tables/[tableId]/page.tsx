import { notFound } from "next/navigation"

import { TableDetailView } from "@/components/manager/floor/table-detail-view"
import { mockTables } from "@/lib/mock-data"

export default async function ManagerTableDetailPage({
  params,
}: {
  params: Promise<{ tableId: string }>
}) {
  const { tableId } = await params
  const exists = mockTables.some((table) => table.id === tableId)
  if (!exists) notFound()

  return <TableDetailView tableId={tableId} />
}
