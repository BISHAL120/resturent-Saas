/**
 * Kitchen read model. Kitchen owns no tables: its tickets are a projection of
 * order items, grouped by station for the display.
 */
import type { ApiContext } from "@/lib/platform/auth"

import { listOpenKitchenItems } from "@/modules/orders"

export type KitchenItemDto = {
  id: string
  orderId: string
  publicReference: string
  tableLabel: string | null
  channel: string
  name: string
  quantity: number
  notes: string | null
  status: string
  station: string
  placedAt: Date
  ageSeconds: number
}

export type KitchenStationDto = {
  station: string
  items: KitchenItemDto[]
}

export async function getKitchenTickets(
  ctx: ApiContext,
): Promise<KitchenStationDto[]> {
  const rows = await listOpenKitchenItems(ctx.tenant.id)
  const now = Date.now()
  const stations = new Map<string, KitchenItemDto[]>()

  for (const row of rows) {
    const item: KitchenItemDto = {
      id: row.id,
      orderId: row.order.id,
      publicReference: row.order.publicReference,
      tableLabel: row.order.tableSession?.table.label ?? null,
      channel: row.order.channel,
      name: row.nameSnapshot,
      quantity: row.quantity,
      notes: row.notes,
      status: row.status,
      station: row.station,
      placedAt: row.order.placedAt,
      ageSeconds: Math.max(0, Math.round((now - row.order.placedAt.getTime()) / 1000)),
    }
    const bucket = stations.get(row.station) ?? []
    bucket.push(item)
    stations.set(row.station, bucket)
  }

  return [...stations.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([station, items]) => ({ station, items }))
}
