/**
 * Mock data for the Elera preview. Deleted once the demo is removed.
 */

export type OrderRow = {
  id: string
  ref: string
  table: string
  guest: string
  items: number
  total: string
  status: "new" | "preparing" | "ready" | "served" | "paid" | "void"
  channel: "dine_in" | "pickup" | "delivery"
  age: string
}

export const MOCK_ORDERS: OrderRow[] = [
  { id: "o1", ref: "ORD-4218", table: "T-04", guest: "Aarav K.", items: 3, total: "₹1,240", status: "preparing", channel: "dine_in", age: "06:12" },
  { id: "o2", ref: "ORD-4217", table: "T-09", guest: "Mira P.", items: 2, total: "₹640", status: "ready", channel: "dine_in", age: "11:48" },
  { id: "o3", ref: "ORD-4216", table: "T-02", guest: "Daniel R.", items: 5, total: "₹2,180", status: "new", channel: "dine_in", age: "01:32" },
  { id: "o4", ref: "ORD-4215", table: "—", guest: "Walk-in", items: 1, total: "₹320", status: "served", channel: "pickup", age: "22:01" },
  { id: "o5", ref: "ORD-4214", table: "T-11", guest: "Priya N.", items: 4, total: "₹1,790", status: "paid", channel: "dine_in", age: "47:09" },
  { id: "o6", ref: "ORD-4213", table: "T-07", guest: "Rahul S.", items: 2, total: "₹820", status: "void", channel: "dine_in", age: "01:03:12" },
  { id: "o7", ref: "ORD-4212", table: "—", guest: "Swiggy #8821", items: 3, total: "₹1,050", status: "preparing", channel: "delivery", age: "04:55" },
  { id: "o8", ref: "ORD-4211", table: "T-03", guest: "Anika M.", items: 2, total: "₹540", status: "ready", channel: "dine_in", age: "14:21" },
]

export const MOCK_KPIS = [
  { label: "Net sales today", value: "₹1,84,320", delta: "+12.4%", deltaTone: "up" as const },
  { label: "Orders today", value: "248", delta: "+8", deltaTone: "up" as const },
  { label: "Avg order value", value: "₹744", delta: "−2.1%", deltaTone: "down" as const },
  { label: "Open tables", value: "11 / 14", delta: "79%", deltaTone: "flat" as const },
  { label: "Prep SLA", value: "94%", delta: "+1.2%", deltaTone: "up" as const },
]

export type MenuItem = {
  id: string
  sku: string
  name: string
  category: string
  price: string
  available: boolean
  soldOut: boolean
}

export const MOCK_MENU: MenuItem[] = [
  { id: "m1", sku: "STA-01", name: "Charred Lamb Ribs", category: "Starters", price: "₹680", available: true, soldOut: false },
  { id: "m2", sku: "STA-04", name: "Truffle Burrata", category: "Starters", price: "₹590", available: true, soldOut: false },
  { id: "m3", sku: "STA-07", name: "Cauliflower Popcorn", category: "Starters", price: "₹320", available: true, soldOut: false },
  { id: "m4", sku: "MAIN-02", name: "Smoked Ghee Roast Chicken", category: "Mains", price: "₹790", available: true, soldOut: false },
  { id: "m5", sku: "MAIN-08", name: "Wild Mushroom Risotto", category: "Mains", price: "₹680", available: true, soldOut: false },
  { id: "m6", sku: "MAIN-11", name: "Lamb Shank Rogan Josh", category: "Mains", price: "₹920", available: true, soldOut: false },
  { id: "m7", sku: "PST-03", name: "Truffle Tagliatelle", category: "Pasta", price: "₹690", available: true, soldOut: false },
  { id: "m8", sku: "DES-01", name: "Saffron Panna Cotta", category: "Desserts", price: "₹380", available: true, soldOut: false },
  { id: "m9", sku: "DES-04", name: "Dark Chocolate Tart", category: "Desserts", price: "₹420", available: false, soldOut: true },
  { id: "m10", sku: "DRK-02", name: "Smoked Negroni", category: "Drinks", price: "₹520", available: true, soldOut: false },
]
