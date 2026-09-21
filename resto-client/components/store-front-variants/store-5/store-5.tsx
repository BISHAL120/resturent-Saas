"use client"

import Image from "next/image"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  Flame,
  Minus,
  Plus,
  Radio,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Wifi,
  X,
  Zap,
} from "lucide-react"
import { useEffect, useMemo, useState } from "react"

import { cn } from "@/lib/utils"

export type Store5View = "home" | "menu" | "orders" | "reviews" | "offers"

interface MenuItem {
  id: number
  name: string
  hangul: string
  category: "Chicken" | "Street" | "BBQ" | "Drinks"
  price: number
  image: string
  desc: string
  spicy?: boolean
}

const STORY_CATEGORIES = [
  { id: "All", label: "All Drops", icon: "✨" },
  { id: "Chicken", label: "Chicken", icon: "🍗" },
  { id: "Street", label: "Street", icon: "🥘" },
  { id: "BBQ", label: "Bulgogi", icon: "🥩" },
  { id: "Drinks", label: "Soju/Bar", icon: "🍶" },
]

const SEOUL_DISHES: MenuItem[] = [
  {
    id: 501,
    name: "Yangnyeom Crispy Wings",
    hangul: "양념치킨",
    category: "Chicken",
    price: 790,
    spicy: true,
    image: "https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=900&q=85",
    desc: "Double-fried crunchy wings in sweet & spicy gochujang glaze.",
  },
  {
    id: 502,
    name: "Honey Butter Boneless",
    hangul: "허니버터",
    category: "Chicken",
    price: 760,
    image: "https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=900&q=85",
    desc: "Crisp chicken bites in acacia honey butter & roasted almond dust.",
  },
  {
    id: 503,
    name: "Truffle Rosé Tteokbokki",
    hangul: "로제떡볶이",
    category: "Street",
    price: 640,
    spicy: true,
    image: "https://images.unsplash.com/photo-1635363638580-c2809d049eee?auto=format&fit=crop&w=900&q=85",
    desc: "Chewy rice cakes, fish cakes & bacon in velvety spicy cream.",
  },
  {
    id: 504,
    name: "Sizzling Beef Bulgogi",
    hangul: "소불고기",
    category: "BBQ",
    price: 880,
    image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=85",
    desc: "Prime sliced ribeye marinated in pear soy on a sizzling cast-iron.",
  },
  {
    id: 505,
    name: "Crispy Seafood Pajeon",
    hangul: "해물파전",
    category: "Street",
    price: 590,
    image: "https://images.unsplash.com/photo-1541544741938-0af808871cc0?auto=format&fit=crop&w=900&q=85",
    desc: "Golden scallion pancake loaded with baby calamari & prawns.",
  },
  {
    id: 506,
    name: "Green Plum Soju Refresher",
    hangul: "매실에이드",
    category: "Drinks",
    price: 290,
    image: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=900&q=85",
    desc: "Fermented green maesil plum extract & botanical soda.",
  },
]

const money = (v: number) => `৳${v.toLocaleString("en-BD")}`

export default function StoreFive({ view = "home" }: { view?: Store5View }) {
  const router = useRouter()
  const [activeStory, setActiveStory] = useState("All")
  const [quantities, setQuantities] = useState<Record<number, number>>({})
  const [hudOpen, setHudOpen] = useState(false)
  const [wifiOpen, setWifiOpen] = useState(false)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("seoul-cart")
      if (saved) setQuantities(JSON.parse(saved))
    } catch {}
  }, [])

  useEffect(() => {
    window.localStorage.setItem("seoul-cart", JSON.stringify(quantities))
  }, [quantities])

  const navigate = (v: Store5View) => {
    const map: Record<Store5View, string> = {
      home: "/store5",
      menu: "/store5/menu",
      orders: "/store5/orders",
      offers: "/store5/offers",
      reviews: "/store5/reviews",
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
    return SEOUL_DISHES.filter((it) => (quantities[it.id] || 0) > 0)
  }, [quantities])

  const cartCount = cartItems.reduce((acc, it) => acc + quantities[it.id], 0)
  const cartSubtotal = cartItems.reduce((acc, it) => acc + it.price * quantities[it.id], 0)

  const filteredDishes = useMemo(() => {
    if (activeStory === "All") return SEOUL_DISHES
    return SEOUL_DISHES.filter((d) => d.category === activeStory)
  }, [activeStory])

  return (
    <div className="min-h-screen bg-[#07090e] text-[#f8fafc] font-sans antialiased pb-24">
      {/* 1. CYBERPUNK LIVE TICKER + HUD HEADER */}
      <header className="sticky top-0 z-40 border-b border-[#1c2233] bg-[#07090e]/95 backdrop-blur-md px-3 py-2">
        <div className="mx-auto flex max-w-md items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate("home")}
              className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-tr from-[#7c3aed] to-[#06b6d4] text-white font-black text-xs shadow-[0_0_12px_rgba(124,58,237,0.5)]"
            >
              SEOUL
            </button>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black tracking-wider text-white uppercase">
                  Neon Seoul
                </span>
                <span className="flex size-1.5 rounded-full bg-[#10b981] animate-ping" />
              </div>
              <p className="text-[9px] text-[#94a3b8]">TABLE 16 · AFTER-DARK</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => navigate("offers")}
              className="px-2 py-1 rounded-md bg-[#131929] border border-[#26314d] text-[10px] font-bold text-[#c084fc] hover:bg-[#1c243b]"
            >
              Drops
            </button>
            <button
              onClick={() => setWifiOpen(true)}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#131929] border border-[#26314d] text-[10px] font-bold text-[#38bdf8]"
            >
              <Wifi className="size-3" />
              <span>5G</span>
            </button>
          </div>
        </div>
      </header>

      {/* Live Table Ticker */}
      <div className="bg-[#101420] border-b border-[#1c2233] px-3 py-1 text-[10px] text-[#94a3b8] flex items-center gap-2 overflow-hidden">
        <span className="flex size-1.5 rounded-full bg-[#f43f5e]" />
        <span className="text-[#c084fc] font-bold shrink-0">LIVE KITCHEN:</span>
        <span className="truncate text-[#cbd5e1]">
          Table 12 ordered Yangnyeom Wings · Table 4 ordered Soju Refresher
        </span>
      </div>

      {/* 2. MAIN LAYOUT: CIRCULAR STORY BUBBLES + 2-COLUMN CYBER GRID */}
      {view === "menu" ? (
        <main className="mx-auto max-w-md p-3 space-y-3">
          {/* Circular Story Categories (Instagram Style) */}
          <div className="flex gap-3 overflow-x-auto no-scrollbar py-1">
            {STORY_CATEGORIES.map((cat) => {
              const active = activeStory === cat.id
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveStory(cat.id)}
                  className="flex flex-col items-center shrink-0 group"
                >
                  <div
                    className={cn(
                      "size-13 rounded-full flex items-center justify-center text-lg p-0.5 transition-transform group-hover:scale-105",
                      active
                        ? "bg-gradient-to-tr from-[#7c3aed] via-[#ec4899] to-[#06b6d4] shadow-[0_0_12px_rgba(124,58,237,0.6)]"
                        : "bg-[#161c2c] border border-[#2a344d]"
                    )}
                  >
                    <div className="size-full rounded-full bg-[#0b0e17] flex items-center justify-center">
                      <span>{cat.icon}</span>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "text-[10px] font-bold mt-1 tracking-tight",
                      active ? "text-[#c084fc]" : "text-[#94a3b8]"
                    )}
                  >
                    {cat.label}
                  </span>
                </button>
              )
            })}
          </div>

          {/* 2-Column Fast Tap Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            {filteredDishes.map((item) => {
              const count = quantities[item.id] || 0
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#1e2638] bg-[#0e121d] p-2 flex flex-col justify-between shadow-md relative overflow-hidden group hover:border-[#7c3aed]/60 transition-all"
                >
                  <div>
                    <div className="relative aspect-4/3 w-full rounded-lg overflow-hidden bg-[#161d2e]">
                      <Image src={item.image} alt={item.name} fill className="object-cover" />
                      {item.spicy && (
                        <span className="absolute top-1 left-1 rounded bg-[#f43f5e] px-1.5 py-0.2 text-[8px] font-black text-white">
                          HOT 🔥
                        </span>
                      )}
                    </div>

                    <div className="mt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] text-[#38bdf8] font-mono">{item.hangul}</span>
                        <span className="text-xs font-black text-white">{money(item.price)}</span>
                      </div>
                      <h3 className="text-xs font-bold text-white leading-tight mt-0.5 line-clamp-1">
                        {item.name}
                      </h3>
                      <p className="text-[10px] text-[#64748b] line-clamp-1 mt-0.5">{item.desc}</p>
                    </div>
                  </div>

                  <div className="mt-2 pt-1 border-t border-[#182030]">
                    {count === 0 ? (
                      <button
                        onClick={() => updateQuantity(item.id, 1)}
                        className="w-full rounded-lg bg-gradient-to-r from-[#7c3aed] to-[#9333ea] py-1.5 text-[10px] font-black text-white shadow-xs hover:brightness-110 flex items-center justify-center gap-1"
                      >
                        <Plus className="size-3" />
                        <span>Tap to Order</span>
                      </button>
                    ) : (
                      <div className="flex items-center justify-between rounded-lg border border-[#7c3aed] bg-[#0a0c10] py-0.5 px-1 text-xs">
                        <button
                          onClick={() => updateQuantity(item.id, -1)}
                          className="px-2 text-[#ec4899] font-bold"
                        >
                          -
                        </button>
                        <span className="font-bold text-[#38bdf8]">{count}</span>
                        <button
                          onClick={() => updateQuantity(item.id, 1)}
                          className="px-2 text-[#38bdf8] font-bold"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </main>
      ) : (
        /* OTHER VIEWS FOR STORE 5 */
        <main className="mx-auto max-w-md p-4 space-y-4">
          {view === "home" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#2b3652] bg-gradient-to-br from-[#161c2d] to-[#0d121f] p-5 text-white">
                <span className="text-[9px] font-bold bg-[#7c3aed] px-2 py-0.5 rounded text-white uppercase">
                  Seoul Table 16
                </span>
                <h2 className="text-xl font-black mt-2">Neon Seoul Night Pocha</h2>
                <p className="text-xs text-[#94a3b8] mt-1">
                  Crispy chicken wings, sizzling bulgogi & cold soju coolers.
                </p>
                <button
                  onClick={() => navigate("menu")}
                  className="mt-3 bg-gradient-to-r from-[#7c3aed] to-[#ec4899] px-4 py-1.5 rounded-lg text-xs font-black"
                >
                  Open Pocha Menu
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  onClick={() => navigate("offers")}
                  className="p-3 bg-[#0e121d] border border-[#1e2638] rounded-xl text-left"
                >
                  <Tag className="size-4 text-[#ec4899] mb-1" />
                  <p className="font-bold text-white">Midnight Drops</p>
                  <p className="text-[10px] text-[#64748b]">Chicken & Soju Deals</p>
                </button>
                <button
                  onClick={() => navigate("reviews")}
                  className="p-3 bg-[#0e121d] border border-[#1e2638] rounded-xl text-left"
                >
                  <Star className="size-4 text-[#fbbf24] mb-1" />
                  <p className="font-bold text-white">4.9 Vibe Score</p>
                  <p className="text-[10px] text-[#64748b]">1,420 nightlife reviews</p>
                </button>
              </div>
            </div>
          )}

          {view === "orders" && (
            <div className="rounded-xl bg-[#0e121d] border border-[#1e2638] p-4 text-xs space-y-3">
              <h3 className="font-bold text-sm text-white">Table 16 Session</h3>
              {cartItems.length === 0 ? (
                <div className="py-6 text-center text-[#64748b]">
                  <p>No bites ordered yet.</p>
                  <button
                    onClick={() => navigate("menu")}
                    className="mt-2 text-xs font-bold text-[#c084fc] underline"
                  >
                    View street menu
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {cartItems.map((it) => (
                    <div key={it.id} className="flex justify-between border-b border-[#1c2438] pb-1.5">
                      <span>
                        {quantities[it.id]}× {it.name}
                      </span>
                      <span className="font-black text-[#38bdf8]">
                        {money(it.price * quantities[it.id])}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between font-bold text-sm pt-1 text-white">
                    <span>Subtotal</span>
                    <span>{money(cartSubtotal)}</span>
                  </div>
                  <button
                    onClick={() => setHudOpen(true)}
                    className="w-full bg-gradient-to-r from-[#7c3aed] to-[#ec4899] text-white py-2 rounded-lg font-black mt-2"
                  >
                    Fire to Pocha Kitchen
                  </button>
                </div>
              )}
            </div>
          )}

          {view === "offers" && (
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold text-white">Seoul Midnight Drops</h3>
              <div className="bg-[#0e121d] border border-[#1e2638] p-3 rounded-xl">
                <span className="text-[9px] font-bold bg-[#7c3aed]/30 text-[#c084fc] px-2 py-0.5 rounded">
                  DROP: SOJUWING
                </span>
                <h4 className="text-xs font-bold text-white mt-1.5">Chicken & Cooler Combo 50% Off</h4>
                <p className="text-[11px] text-[#94a3b8]">Applicable directly for Table 16.</p>
                <button
                  onClick={() => navigate("menu")}
                  className="mt-2 text-xs font-bold text-[#38bdf8] underline"
                >
                  Order Drop →
                </button>
              </div>
            </div>
          )}

          {view === "reviews" && (
            <div className="space-y-2">
              <div className="bg-[#0e121d] border border-[#1e2638] p-3 rounded-xl text-center">
                <div className="text-2xl font-black text-white">4.9 / 5.0</div>
                <p className="text-[10px] text-[#64748b]">Based on 1,420 Hongdae vibe reviews</p>
              </div>
              <div className="bg-[#0e121d] border border-[#1e2638] p-3 rounded-xl text-xs">
                <p className="font-bold text-white">Jae-won K.</p>
                <p className="text-[11px] text-[#94a3b8] mt-0.5">
                  Best Yangnyeom crunch in town. High-speed table ordering is top tier!
                </p>
              </div>
            </div>
          )}
        </main>
      )}

      {/* 3. GLOWING CYBERPUNK BOTTOM HUD */}
      {cartCount > 0 && (
        <div className="fixed bottom-3 left-3 right-3 z-40">
          <div className="mx-auto flex max-w-md items-center justify-between rounded-xl bg-[#0e121d] border border-[#7c3aed] p-2.5 text-white shadow-[0_0_20px_rgba(124,58,237,0.5)]">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-[#7c3aed] text-xs font-black">
                {cartCount}
              </span>
              <div>
                <p className="text-[9px] text-[#94a3b8] uppercase font-bold">Table 16 Tab</p>
                <p className="text-xs font-black text-[#38bdf8]">{money(cartSubtotal)}</p>
              </div>
            </div>

            <button
              onClick={() => setHudOpen(true)}
              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#7c3aed] to-[#ec4899] px-3.5 py-1.5 text-xs font-black text-white hover:brightness-110"
            >
              <span>FIRE ORDER</span>
              <ArrowRight className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Wi-Fi Modal */}
      {wifiOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-xs rounded-xl bg-[#0e121d] p-4 shadow-xl border border-[#2b3652] text-center">
            <div className="flex justify-end">
              <button onClick={() => setWifiOpen(false)}>
                <X className="size-4 text-[#64748b]" />
              </button>
            </div>
            <h3 className="text-xs font-black text-white">Table 16 5G Wi-Fi</h3>
            <div className="mt-2 rounded bg-[#07090e] p-2 text-xs font-mono text-[#38bdf8] border border-[#1e2638]">
              <div>SSID: NeonSeoul_5G</div>
              <div className="font-bold mt-1 text-white">Pass: seoulpocha5g</div>
            </div>
            <button
              onClick={() => setWifiOpen(false)}
              className="mt-3 w-full rounded bg-gradient-to-r from-[#7c3aed] to-[#ec4899] py-1.5 text-xs font-black text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* HUD Drawer */}
      {hudOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70">
          <div className="w-full max-w-md mx-auto rounded-t-xl bg-[#0e121d] p-4 shadow-2xl border-t border-[#7c3aed]">
            <div className="flex justify-between items-center border-b border-[#1e2638] pb-2">
              <h3 className="text-xs font-black text-white">Table 16 Batch</h3>
              <button onClick={() => setHudOpen(false)}>
                <X className="size-4 text-[#64748b]" />
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto py-2 space-y-2 text-xs">
              {cartItems.map((it) => (
                <div key={it.id} className="flex justify-between items-center">
                  <span>
                    {quantities[it.id]}× {it.name}
                  </span>
                  <span className="font-black text-[#38bdf8]">
                    {money(it.price * quantities[it.id])}
                  </span>
                </div>
              ))}
            </div>
            <div className="border-t border-[#1e2638] pt-2 text-xs font-bold flex justify-between text-white">
              <span>Total</span>
              <span>{money(cartSubtotal)}</span>
            </div>
            <button
              onClick={() => {
                setQuantities({})
                setHudOpen(false)
                navigate("orders")
              }}
              className="mt-3 w-full rounded-lg bg-gradient-to-r from-[#7c3aed] to-[#ec4899] py-2 text-xs font-black text-white"
            >
              Confirm to Kitchen
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
