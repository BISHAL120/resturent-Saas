/**
 * Kitchen station derivations for manager oversight.
 *
 * The existing KDS ticket wall is order-level; stations are derived by
 * grouping open tickets' items by their station string so manager views can
 * show load without inventing per-station records.
 */
export type KdsTicketLike = {
  orderId: string
  publicReference: string
  status: string
  tableLabel: string | null
  placedAt: string
  items: Array<{
    id: string
    name: string
    quantity: number
    station: string
    status: string
  }>
}

export type StationLoad = {
  station: string
  tickets: number
  items: number
  readyItems: number
  oldestMinutes: number
}

export function stationLoad(
  tickets: readonly KdsTicketLike[],
  now: number
): StationLoad[] {
  const byStation = new Map<string, StationLoad>()
  for (const ticket of tickets) {
    if (["completed", "cancelled", "served"].includes(ticket.status)) continue
    const age = Math.max(
      0,
      Math.floor((now - new Date(ticket.placedAt).getTime()) / 60_000)
    )
    for (const item of ticket.items) {
      if (item.status === "served") continue
      const station = item.station || "Unassigned"
      const entry = byStation.get(station) ?? {
        station,
        tickets: 0,
        items: 0,
        readyItems: 0,
        oldestMinutes: 0,
      }
      entry.tickets += 1
      entry.items += 1
      if (item.status === "ready") entry.readyItems += 1
      entry.oldestMinutes = Math.max(entry.oldestMinutes, age)
      byStation.set(station, entry)
    }
  }
  return [...byStation.values()].sort((a, b) => b.items - a.items)
}
