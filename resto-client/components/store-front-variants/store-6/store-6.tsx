"use client"

import Image from "next/image"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  Check,
  Clock,
  Leaf,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Wifi,
  X,
} from "lucide-react"
import { useEffect, useMemo, useState } from "react"

import { cn } from "@/lib/utils"

export type Store6View = "home" | "menu" | "orders" | "reviews" | "offers"

interface MenuItem {
  id: number
  name: string
  nordic: string
  category: "Smørrebrød" | "Mains" | "Bakes & Coffee"
  price: number
  provenance: string
  image: string
  desc: string
}

const HARVEST_CATEGORIES = ["All", "Smørrebrød", "Mains", "Bakes & Coffee"] as const

const HARVEST_ITEMS: MenuItem[] = [
  {
    id: 601,
    name: "Smoked Salmon Smørrebrød",
    nordic: "Gravlax på rugbrød",
    category: "Smørrebrød",
    price: 680,
    provenance: "Fjord Caught",
    image: "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=85",
    desc: "Cold-smoked salmon on dark seeded rye with pickled radish & dill cream.",
  },
  {
    id: 602,
    name: "Swedish Farm Meatballs",
    nordic: "Köttbullar & lingon",
    category: "Mains",
    price: 820,
    provenance: "Free-Range Farm",
    image: "https://images.unsplash.com/photo-1529042410759-befb1204b468?auto=format&fit=crop&w=900&q=85",
    desc: "Beef & veal meatballs with buttered potato purée, lingonberry & cream gravy.",
  },
  {
    id: 603,
    name: "Wild Chanterelle Toast",
    nordic: "Skogssvamp på surdeg",
    category: "Smørrebrød",
    price: 590,
    provenance: "Foraged Daily",
    image: "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=900&q=85",
    desc: "Sautéed wild golden chanterelles, whipped goat curd & thyme sourdough.",
  },
  {
    id: 604,
    name: "Cardamom & Cinnamon Knot",
    nordic: "Kardemummabulle",
    category: "Bakes & Coffee",
    price: 320,
    provenance: "Morning Bake",
    image: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=85",
    desc: "Slow-fermented Scandinavian bun with green cardamom & pearl sugar.",
  },
  {
    id: 605,
    name: "Nordic Light Roast Filter",
    nordic: "Dagens kaffe",
    category: "Bakes & Coffee",
    price: 290,
    provenance: "Single Origin",
    image: "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=900&q=85",
    desc: "Washed Ethiopian beans brewed on Kalita Wave with citrus & floral finish.",
  },
]

const money = (v: number) => `৳${v.toLocaleString("en-BD")}`

export default function StoreSix({ view = "home" }: { view?: Store6View }) {
  const router = useRouter()
  const [activeCategory, setActiveCategory] = useState("All")
  const [quantities, setQuantities] = useState<Record<number, number>>({})
  const [cedarOpen, setCedarOpen] = useState(false)
  const [wifiOpen, setWifiOpen] = useState(false)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("nordic-cart")
      if (saved) setQuantities(JSON.parse(saved))
    } catch {}
  }, [])

  useEffect(() => {
    window.localStorage.setItem("nordic-cart", JSON.stringify(quantities))
  }, [quantities])

  const navigate = (v: Store6View) => {
    const map: Record<Store6View, string> = {
      home: "/store6",
      menu: "/store6/menu",
      orders: "/store6/orders",
      offers: "/store6/offers",
      reviews: "/store6/reviews",
    }
    router.push(map[v])
  }

  const updateQuantity = (id: number, delta: number) => {
    setQuantities((prev) => ({
      ...prev,
      [id]: Math.max(0, (prev[id] || 0) + delta),
    }))
  }

  const cartItems = useMemo(() => {
    return HARVEST_ITEMS.filter((it) => (quantities[it.id] || 0) > 0)
  }, [quantities])

  const cartCount = cartItems.reduce((acc, it) => acc + quantities[it.id], 0)
  const cartSubtotal = cartItems.reduce((acc, it) => acc + it.price * quantities[it.id], 0)

  const displayedItems = useMemo(() => {
    if (activeCategory === "All") return HARVEST_ITEMS
    return HARVEST_ITEMS.filter((it) => it.category === activeCategory)
  }, [activeCategory])

  return (
    <div className="min-h-screen bg-[#f4f0eb] text-[#242b35] font-sans antialiased pb-24">
      {/* 1. TOP HYGGE BIRCH HEADER */}
      <header className="sticky top-0 z-40 border-b border-[#e2d8cc] bg-[#f4f0eb]/95 backdrop-blur-md px-4 py-3">
        <div className="mx-auto flex max-w-md items-center justify-between">
          <button onClick={() => navigate("home")} className="text-left flex items-center gap-2">
            <div className="size-8 rounded-lg bg-[#2b3a42] text-[#f4f0eb] font-bold text-xs flex items-center justify-center">
              NW
            </div>
            <div>
              <h1 className="text-xs font-bold tracking-tight text-[#2b3a42] leading-tight">
                The Nordic Wood
              </h1>
              <p className="text-[9px] text-[#6b7c85]">Farm Table 07 · Harvest Week 38</p>
            </div>
          </button>

          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => navigate("offers")}
              className="rounded-full bg-[#ece4d8] px-2.5 py-1 text-[10px] font-semibold text-[#2b3a42] hover:bg-[#e0d6c8]"
            >
              Fika Deals
            </button>
            <button
              onClick={() => setWifiOpen(true)}
              className="flex items-center gap-1 rounded-full bg-[#ece4d8] px-2.5 py-1 text-[10px] font-semibold text-[#2b3a42]"
            >
              <Wifi className="size-3 text-[#15803d]" />
              <span>Net</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. MAIN LAYOUT: FULL-WIDTH CLEAN HARVEST FEED WITH TOP SEGMENTED BAR */}
      {view === "menu" ? (
        <main className="mx-auto max-w-md p-4 space-y-4">
          {/* Top Segmented Category Filter */}
          <div className="flex bg-[#e8ded2] p-1 rounded-xl text-xs font-semibold">
            {HARVEST_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={cn(
                  "flex-1 py-1.5 rounded-lg text-[11px] transition-all text-center truncate px-1",
                  activeCategory === cat
                    ? "bg-white text-[#2b3a42] shadow-2xs font-bold"
                    : "text-[#64748b] hover:text-[#242b35]"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Full-Width Airy Clean Cards */}
          <div className="space-y-3.5">
            {displayedItems.map((item) => {
              const count = quantities[item.id] || 0
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#e2d8cc] bg-white overflow-hidden shadow-2xs"
                >
                  <div className="relative aspect-16/9 w-full bg-[#e8e2d8]">
                    <Image src={item.image} alt={item.name} fill className="object-cover" />
                    <span className="absolute top-2 left-2 rounded-md bg-[#2b3a42]/90 backdrop-blur-xs px-2 py-0.5 text-[9px] font-semibold text-white flex items-center gap-1">
                      <Leaf className="size-2.5 text-[#34d399]" />
                      <span>{item.provenance}</span>
                    </span>
                  </div>

                  <div className="p-3.5">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-[#2b3a42]">{item.name}</h3>
                        <p className="text-[10px] text-[#6b7c85] font-serif italic">{item.nordic}</p>
                      </div>
                      <span className="text-sm font-bold text-[#2b3a42]">{money(item.price)}</span>
                    </div>

                    <p className="text-[11px] text-[#55636c] mt-1 leading-snug">{item.desc}</p>

                    <div className="mt-3 flex items-center justify-between border-t border-[#f4f0eb] pt-2.5">
                      <span className="text-[10px] text-[#15803d] font-semibold">Organic Harvest</span>

                      {count === 0 ? (
                        <button
                          onClick={() => updateQuantity(item.id, 1)}
                          className="flex items-center gap-1 rounded-lg bg-[#2b3a42] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#3d505a]"
                        >
                          <Plus className="size-3" />
                          <span>Select</span>
                        </button>
                      ) : (
                        <div className="flex items-center rounded-lg border border-[#2b3a42] bg-[#f4f0eb] text-xs font-bold">
                          <button
                            onClick={() => updateQuantity(item.id, -1)}
                            className="px-2.5 py-1 text-[#2b3a42]"
                          >
                            -
                          </button>
                          <span className="px-1 text-[#2b3a42]">{count}</span>
                          <button
                            onClick={() => updateQuantity(item.id, 1)}
                            className="px-2.5 py-1 text-[#2b3a42]"
                          >
                            +
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </main>
      ) : (
        /* OTHER VIEWS FOR STORE 6 */
        <main className="mx-auto max-w-md p-4 space-y-4">
          {view === "home" && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#2b3a42] text-white p-5">
                <span className="text-[10px] font-bold text-[#34d399] bg-white/10 px-2 py-0.5 rounded">
                  Farm Table 07
                </span>
                <h2 className="text-xl font-bold font-serif mt-2">The Nordic Wood</h2>
                <p className="text-xs text-[#cbd5e1] mt-1 max-w-[240px]">
                  Fresh rye smørrebrød, Swedish meatballs & Kalita single-origin filter coffee.
                </p>
                <button
                  onClick={() => navigate("menu")}
                  className="mt-4 bg-white text-[#2b3a42] font-bold text-xs px-4 py-2 rounded-lg flex items-center gap-1.5"
                >
                  <span>Open Harvest Menu</span>
                  <ArrowRight className="size-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  onClick={() => navigate("offers")}
                  className="p-3 bg-white border border-[#e2d8cc] rounded-xl text-left"
                >
                  <Tag className="size-4 text-[#d97706] mb-1" />
                  <p className="font-bold text-[#2b3a42]">Fika Privileges</p>
                  <p className="text-[10px] text-[#6b7c85]">Knot & Coffee ৳550</p>
                </button>
                <button
                  onClick={() => navigate("reviews")}
                  className="p-3 bg-white border border-[#e2d8cc] rounded-xl text-left"
                >
                  <Star className="size-4 text-[#d97706] mb-1" />
                  <p className="font-bold text-[#2b3a42]">4.9 Hygge Score</p>
                  <p className="text-[10px] text-[#6b7c85]">1,120 guests</p>
                </button>
              </div>
            </div>
          )}

          {view === "orders" && (
            <div className="rounded-2xl bg-white border border-[#e2d8cc] p-4 text-xs space-y-3">
              <h3 className="font-bold text-sm text-[#2b3a42]">Table 07 Harvest Tab</h3>
              {cartItems.length === 0 ? (
                <div className="py-6 text-center text-[#6b7c85]">
                  <p>Your table tab is empty.</p>
                  <button
                    onClick={() => navigate("menu")}
                    className="mt-2 text-xs font-bold text-[#2b3a42] underline"
                  >
                    View harvest items
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {cartItems.map((it) => (
                    <div key={it.id} className="flex justify-between border-b border-[#f4f0eb] pb-1.5">
                      <span>
                        {quantities[it.id]}× {it.name}
                      </span>
                      <span className="font-bold text-[#2b3a42]">
                        {money(it.price * quantities[it.id])}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between font-bold text-sm pt-1 text-[#2b3a42]">
                    <span>Subtotal</span>
                    <span>{money(cartSubtotal)}</span>
                  </div>
                  <button
                    onClick={() => setCedarOpen(true)}
                    className="w-full bg-[#2b3a42] text-white py-2 rounded-lg font-bold mt-2"
                  >
                    Review Table Tab
                  </button>
                </div>
              )}
            </div>
          )}

          {view === "offers" && (
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold text-[#2b3a42]">Fika & Daily Privileges</h3>
              <div className="bg-white border border-[#e2d8cc] p-3.5 rounded-xl">
                <span className="text-[9px] font-bold bg-[#fef3c7] text-[#d97706] px-2 py-0.5 rounded">
                  CODE: HYGGE
                </span>
                <h4 className="text-xs font-bold text-[#2b3a42] mt-1.5">
                  Cardamom Knot & Filter Coffee Combo
                </h4>
                <p className="text-[11px] text-[#6b7c85]">Special table price ৳550.</p>
                <button
                  onClick={() => navigate("menu")}
                  className="mt-2 text-xs font-bold text-[#2b3a42] underline"
                >
                  Order Fika →
                </button>
              </div>
            </div>
          )}

          {view === "reviews" && (
            <div className="space-y-2">
              <div className="bg-white border border-[#e2d8cc] p-4 rounded-xl text-center">
                <div className="text-2xl font-serif font-bold text-[#2b3a42]">4.9 / 5.0</div>
                <p className="text-[10px] text-[#6b7c85]">1,120 organic dining reviews</p>
              </div>
              <div className="bg-white border border-[#e2d8cc] p-3 rounded-xl text-xs">
                <p className="font-bold text-[#2b3a42]">Freja L.</p>
                <p className="text-[11px] text-[#55636c] mt-0.5">
                  Pure Stockholm nostalgia. The gravlax smørrebrød is fresh and perfectly seasoned.
                </p>
              </div>
            </div>
          )}
        </main>
      )}

      {/* 3. SCANDINAVIAN CEDAR SLIP BAR */}
      {cartCount > 0 && (
        <div className="fixed bottom-3 left-4 right-4 z-40">
          <div className="mx-auto flex max-w-md items-center justify-between rounded-xl bg-[#2b3a42] p-3 text-white shadow-xl">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-md bg-[#d97706] text-xs font-bold">
                {cartCount}
              </span>
              <div>
                <p className="text-[9px] text-[#cbd5e1] uppercase">Table 07 Harvest Tab</p>
                <p className="text-xs font-bold">{money(cartSubtotal)}</p>
              </div>
            </div>

            <button
              onClick={() => setCedarOpen(true)}
              className="flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-bold text-[#2b3a42] hover:bg-[#e8ded2]"
            >
              <span>View Tab</span>
              <ArrowRight className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Wi-Fi Dialog */}
      {wifiOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-xs rounded-2xl bg-white p-4 shadow-xl border border-[#e2d8cc] text-center">
            <div className="flex justify-end">
              <button onClick={() => setWifiOpen(false)}>
                <X className="size-4 text-[#6b7c85]" />
              </button>
            </div>
            <h3 className="text-xs font-bold text-[#2b3a42]">Table 07 Fiber Net</h3>
            <div className="mt-2 rounded-lg bg-[#f4f0eb] p-2 text-xs font-mono text-[#242b35] border border-[#e2d8cc]">
              <div>SSID: NordicWood_Guest</div>
              <div className="font-bold mt-1">Pass: nordicwoodguest</div>
            </div>
            <button
              onClick={() => setWifiOpen(false)}
              className="mt-3 w-full rounded-lg bg-[#2b3a42] py-1.5 text-xs font-bold text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Cedar Drawer */}
      {cedarOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40">
          <div className="w-full max-w-md mx-auto rounded-t-2xl bg-white p-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#f4f0eb] pb-2">
              <h3 className="text-xs font-bold text-[#2b3a42]">Table 07 Order</h3>
              <button onClick={() => setCedarOpen(false)}>
                <X className="size-4 text-[#6b7c85]" />
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto py-2 space-y-2 text-xs">
              {cartItems.map((it) => (
                <div key={it.id} className="flex justify-between items-center">
                  <span>
                    {quantities[it.id]}× {it.name}
                  </span>
                  <span className="font-bold text-[#2b3a42]">
                    {money(it.price * quantities[it.id])}
                  </span>
                </div>
              ))}
            </div>
            <div className="border-t border-[#f4f0eb] pt-2 text-xs font-bold flex justify-between text-[#2b3a42]">
              <span>Total</span>
              <span>{money(cartSubtotal)}</span>
            </div>
            <button
              onClick={() => {
                setQuantities({})
                setCedarOpen(false)
                navigate("orders")
              }}
              className="mt-3 w-full rounded-xl bg-[#2b3a42] py-2 text-xs font-bold text-white"
            >
              Send to Farm Kitchen
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
