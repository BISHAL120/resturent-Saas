export type KitchenItem = {
  id: string
  orderId: string
  publicReference: string
  tableLabel: string | null
  channel: string
  name: string
  quantity: number
  notes: string | null
  status: "pending" | "preparing"
  station: string
  placedAt: string
  ageSeconds: number
}

export type KitchenStation = {
  station: string
  items: KitchenItem[]
}

export type KitchenTicket = {
  orderId: string
  publicReference: string
  tableLabel: string | null
  channel: string
  placedAt: string
  items: KitchenItem[]
}

export type KitchenStationTickets = {
  station: string
  tickets: KitchenTicket[]
}
