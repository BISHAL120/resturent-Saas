import type {
  KitchenStation,
  KitchenStationTickets,
  KitchenTicket,
} from "./types"

/** Group each station's items into per-order tickets, oldest first. */
export function groupTickets(
  stations: readonly KitchenStation[],
): KitchenStationTickets[] {
  return stations
    .map((station) => {
      const byOrder = new Map<string, KitchenTicket>()
      for (const item of station.items) {
        const existing = byOrder.get(item.orderId)
        if (existing) {
          existing.items.push(item)
        } else {
          byOrder.set(item.orderId, {
            orderId: item.orderId,
            publicReference: item.publicReference,
            tableLabel: item.tableLabel,
            channel: item.channel,
            placedAt: item.placedAt,
            items: [item],
          })
        }
      }
      const tickets = [...byOrder.values()].sort(
        (a, b) => Date.parse(a.placedAt) - Date.parse(b.placedAt),
      )
      return { station: station.station, tickets }
    })
    .filter((station) => station.tickets.length > 0)
    .sort((a, b) => a.station.localeCompare(b.station))
}

/** mm:ss, capped visually at 99:59. */
export function formatAge(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const minutes = Math.min(99, Math.floor(safe / 60))
  const rest = safe % 60
  return String(minutes).padStart(2, "0") + ":" + String(rest).padStart(2, "0")
}

export function ticketAgeSeconds(ticket: KitchenTicket, now: number): number {
  const placed = Date.parse(ticket.placedAt)
  if (Number.isNaN(placed)) return 0
  return Math.max(0, Math.floor((now - placed) / 1000))
}

export function countItems(stations: readonly KitchenStationTickets[]): number {
  return stations.reduce(
    (sum, station) =>
      sum + station.tickets.reduce((n, ticket) => n + ticket.items.length, 0),
    0,
  )
}

export type { KitchenStationTickets }
