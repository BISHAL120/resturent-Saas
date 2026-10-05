/**
 * Waiter — table workspace.
 *
 * One table: ticket, guest requests and the bill. The id is validated
 * against the floor plan so unknown tables 404 instead of half-rendering.
 */
import { notFound } from "next/navigation"

import { TableWorkspace } from "@/components/waiter/table-workspace"
import { mockTables } from "@/lib/mock-data"

export default async function WaiterTablePage({
  params,
}: {
  params: Promise<{ tableId: string }>
}) {
  const { tableId } = await params
  const table = mockTables.find((t) => t.id === tableId)
  if (!table) notFound()

  return <TableWorkspace tableId={tableId} />
}
