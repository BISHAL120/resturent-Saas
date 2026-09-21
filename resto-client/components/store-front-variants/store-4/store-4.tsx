"use client"

import Image from "next/image"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  BellRing,
  Check,
  ChevronRight,
  Clock,
  Coffee,
  Copy,
  Croissant,
  Heart,
  Info,
  Minus,
  Plus,
  Receipt,
  Search,
  Share2,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  UtensilsCrossed,
  Wifi,
  X,
} from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"

import { cn } from "@/lib/utils"

export type Store4View = "home" | "menu" | "orders" | "reviews" | "offers"

export interface BakeryItem {
  id: number
  name: string
  category: "Bakery" | "Brunch" | "Mains" | "Coffee"
  price: number
  description: string
  dietary?: "Vegetarian" | "Gluten-Free" | "Chef's Choice"
  bakedTime?: string
  calories?: string
  pairing?: string
  ingredients?: string[]
  allergens?: string
  image: string
}

const CATEGORIES = [
  { id: "all", label: "All Items", icon: Sparkles },
  { id: "Bakery", label: "Fresh Bakery", icon: Croissant },
  { id: "Brunch", label: "All-Day Brunch", icon: UtensilsCrossed },
  { id: "Mains", label: "Savory Mains", icon: Heart },
  { id: "Coffee", label: "Specialty Coffee", icon: Coffee },
] as const

const DIETARY_FILTERS = [
  { id: "all", label: "All Creations" },
  { id: "Vegetarian", label: "Vegetarian 🌿" },
  { id: "Gluten-Free", label: "Gluten-Free 🌾" },
  { id: "Chef's Choice", label: "Chef's Choice ⭐" },
] as const

const DISHES: BakeryItem[] = [
  {
    id: 401,
    name: "Almond Cream Croissant",
    category: "Bakery",
    price: 380,
    description: "Twice-baked butter croissant filled with velvety almond frangipane & toasted flakes.",
    dietary: "Vegetarian",
    bakedTime: "Freshly baked 15m ago",
    calories: "340 kcal",
    pairing: "Pairs best with Madagascar Vanilla Bean Latte",
    ingredients: ["French butter", "Almond flour", "Flaked almonds", "Powdered sugar"],
    allergens: "Contains gluten, dairy, tree nuts",
    image: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 402,
    name: "Truffle Brioche Melt",
    category: "Brunch",
    price: 740,
    description: "Toasted artisan brioche with melted Gruyère, roasted turkey, creamy béchamel & black truffle shavings.",
    dietary: "Chef's Choice",
    bakedTime: "Made to order",
    calories: "580 kcal",
    pairing: "Pairs best with Sparkling Garden Citrus Soda",
    ingredients: ["Artisan brioche", "Aged Gruyère", "Smoked turkey", "Black summer truffle", "Béchamel"],
    allergens: "Contains gluten, dairy",
    image: "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 403,
    name: "Avocado & Poached Egg Toast",
    category: "Brunch",
    price: 590,
    description: "Charred sourdough topped with crushed Hass avocado, organic poached egg, Danish feta & herb vinaigrette.",
    dietary: "Vegetarian",
    bakedTime: "Made to order",
    calories: "420 kcal",
    pairing: "Pairs best with Freshly Brewed Filter Roast",
    ingredients: ["Artisan sourdough", "Hass avocado", "Free-range egg", "Danish feta", "Cold-pressed olive oil"],
    allergens: "Contains gluten, egg, dairy",
    image: "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 404,
    name: "Herb-Crusted Sea Bass",
    category: "Mains",
    price: 1180,
    description: "Pan-seared Mediterranean sea bass fillet, crushed rosemary potatoes, buttered asparagus & lemon velouté.",
    dietary: "Gluten-Free",
    bakedTime: "Made to order",
    calories: "520 kcal",
    pairing: "Pairs best with Sparkling Mineral Water & Lime",
    ingredients: ["Fresh sea bass", "Crushed potatoes", "Fresh thyme & dill", "Asparagus", "Lemon emulsion"],
    allergens: "Contains fish, dairy",
    image: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 405,
    name: "Pistachio Raspberry Tart",
    category: "Bakery",
    price: 490,
    description: "Crisp butter shortcrust filled with Sicilian pistachio ganache, fresh wild raspberries & edible gold leaf.",
    dietary: "Vegetarian",
    bakedTime: "Chilled morning batch",
    calories: "380 kcal",
    pairing: "Pairs best with Double Espresso",
    ingredients: ["Shortcrust pastry", "Bronte pistachio ganache", "Fresh raspberries", "Gold leaf"],
    allergens: "Contains gluten, dairy, tree nuts",
    image: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 406,
    name: "Madagascar Vanilla Bean Latte",
    category: "Coffee",
    price: 360,
    description: "Double shot of single-origin espresso, steamed velvety milk infused with organic Madagascar vanilla bean syrup.",
    dietary: "Vegetarian",
    bakedTime: "Freshly extracted",
    calories: "190 kcal",
    pairing: "Pairs best with Almond Cream Croissant",
    ingredients: ["Single-origin espresso", "Whole milk (or Oat milk)", "Madagascar vanilla bean"],
    allergens: "Contains dairy (Oat milk alternative available)",
    image: "https://images.unsplash.com/photo-1534778101976-62847782c213?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 407,
    name: "Wild Mushroom Sourdough Tartine",
    category: "Brunch",
    price: 620,
    description: "Pan-roasted forest mushrooms sautéed in garlic thyme butter, whipped ricotta & aged parmesan on country bread.",
    dietary: "Vegetarian",
    bakedTime: "Made to order",
    calories: "460 kcal",
    pairing: "Pairs best with Hot Cappuccino",
    ingredients: ["Wild chanterelles & cremini", "Whipped ricotta", "Garlic butter", "Rustic sourdough", "Aged parmesan"],
    allergens: "Contains gluten, dairy",
    image: "https://images.unsplash.com/photo-1608897013039-887f21d8c804?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 408,
    name: "Belgian Chocolate Hazelnut Babka",
    category: "Bakery",
    price: 420,
    description: "Warm braided brioche yeast loaf swirled with 70% dark Belgian chocolate fudge and roasted hazelnuts.",
    dietary: "Vegetarian",
    bakedTime: "Freshly baked 30m ago",
    calories: "410 kcal",
    pairing: "Pairs best with Flat White",
    ingredients: ["Brioche yeast dough", "70% Belgian dark chocolate", "Piedmont hazelnuts", "Sugar syrup glaze"],
    allergens: "Contains gluten, dairy, tree nuts",
    image: "https://images.unsplash.com/photo-1589367920969-ab8e050bbb04?auto=format&fit=crop&w=800&q=80",
  },
]

const formatBDT = (amount: number) => `৳${amount.toLocaleString("en-BD")}`

export default function StoreFour({ view = "home" }: { view?: Store4View }) {
  const router = useRouter()
  const [quantities, setQuantities] = useState<Record<number, number>>({})
  const [isReady, setIsReady] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [dietaryFilter, setDietaryFilter] = useState<string>("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedItem, setSelectedItem] = useState<BakeryItem | null>(null)
  const [trayDrawerOpen, setTrayDrawerOpen] = useState(false)
  const [wifiModalOpen, setWifiModalOpen] = useState(false)
  const [copiedWifi, setCopiedWifi] = useState(false)
  const [serviceCallState, setServiceCallState] = useState<"idle" | "calling" | "called">("idle")
  const [diningMode, setDiningMode] = useState<"dine-in" | "takeaway">("dine-in")
  const [selectedExtras, setSelectedExtras] = useState<string[]>(["Salted Farm Butter"])
  const [specialInstructions, setSpecialInstructions] = useState("")
  const [orderSent, setOrderSent] = useState(false)

  // 1. Safe localStorage sync
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("botanical-bakehouse-cart")
      if (saved) {
        setQuantities(JSON.parse(saved))
      }
    } catch {
      // Ignore parse errors
    }
    setIsReady(true)
  }, [])

  useEffect(() => {
    if (isReady) {
      window.localStorage.setItem("botanical-bakehouse-cart", JSON.stringify(quantities))
    }
  }, [quantities, isReady])

  const navigate = (v: Store4View) => {
    const map: Record<Store4View, string> = {
      home: "/store4",
      menu: "/store4/menu",
      orders: "/store4/orders",
      offers: "/store4/offers",
      reviews: "/store4/reviews",
    }
    router.push(map[v])
  }

  const updateQuantity = (id: number, delta: number) => {
    setQuantities((prev) => {
      const current = prev[id] || 0
      const next = Math.max(0, current + delta)
      const copy = { ...prev }
      if (next === 0) {
        delete copy[id]
      } else {
        copy[id] = next
      }
      return copy
    })
  }

  const cartItems = useMemo(() => {
    return DISHES.filter((d) => (quantities[d.id] || 0) > 0)
  }, [quantities])

  const totalCount = cartItems.reduce((sum, d) => sum + (quantities[d.id] || 0), 0)
  const subtotal = cartItems.reduce((sum, d) => sum + d.price * (quantities[d.id] || 0), 0)
  const serviceFee = Math.round(subtotal * 0.05)
  const grandTotal = subtotal + serviceFee

  const filteredDishes = useMemo(() => {
    return DISHES.filter((dish) => {
      if (selectedCategory !== "all" && dish.category !== selectedCategory) {
        return false
      }
      if (dietaryFilter !== "all" && dish.dietary !== dietaryFilter) {
        return false
      }
      if (searchQuery.trim() !== "") {
        const query = searchQuery.toLowerCase()
        return (
          dish.name.toLowerCase().includes(query) ||
          dish.description.toLowerCase().includes(query) ||
          dish.category.toLowerCase().includes(query)
        )
      }
      return true
    })
  }, [selectedCategory, dietaryFilter, searchQuery])

  const handleCallServer = () => {
    setServiceCallState("calling")
    setTimeout(() => {
      setServiceCallState("called")
      setTimeout(() => setServiceCallState("idle"), 4000)
    }, 600)
  }

  const copyWifiPassword = () => {
    navigator.clipboard?.writeText("freshroast2026")
    setCopiedWifi(true)
    setTimeout(() => setCopiedWifi(false), 2500)
  }

  const toggleExtra = (extra: string) => {
    setSelectedExtras((prev) =>
      prev.includes(extra) ? prev.filter((e) => e !== extra) : [...prev, extra]
    )
  }

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-[#1D2A24] font-sans antialiased pb-28 select-none">
      {/* 1. TOP BOTANICAL MASTHEAD & UTILITIES */}
      <header className="sticky top-0 z-30 border-b border-[#EBE4D8] bg-[#FDFBF7]/95 backdrop-blur-md px-4 py-3">
        <div className="mx-auto max-w-lg">
          {/* Top Status Strip */}
          <div className="flex items-center justify-between text-[11px] text-[#526359] border-b border-[#ECE5DA] pb-2">
            <div className="flex items-center gap-1.5 font-medium">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-600"></span>
              </span>
              <span className="text-[#845E2A] font-semibold">Baking Fresh Daily</span>
              <span className="text-[#C2B7A5]">·</span>
              <span className="text-[#1A382B] font-bold">Table 04 (Garden Terrace)</span>
            </div>

            {/* Quick Touch Utilities */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleCallServer}
                className={cn(
                  "px-2 py-0.5 rounded-full text-[10px] font-medium transition-all flex items-center gap-1 active:scale-95 border",
                  serviceCallState === "called"
                    ? "bg-[#1A382B] text-[#E8EFE9] border-[#1A382B]"
                    : "bg-[#F3EDE2] text-[#1A382B] border-[#DFD5C4] hover:bg-[#EAE2D3]"
                )}
                title="Call server for table assistance"
              >
                <BellRing className="size-3 text-[#B8860B]" />
                <span>{serviceCallState === "called" ? "Server Called" : "Call Server"}</span>
              </button>

              <button
                onClick={() => setWifiModalOpen(true)}
                className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#F3EDE2] text-[#1A382B] border border-[#DFD5C4] flex items-center gap-1 active:scale-95 hover:bg-[#EAE2D3]"
                title="View guest Wi-Fi details"
              >
                <Wifi className="size-3 text-[#1A382B]" />
                <span>Wi-Fi</span>
              </button>
            </div>
          </div>

          {/* Restaurant Title & Monogram */}
          <div className="pt-3 pb-1 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="size-10 rounded-full bg-[#1A382B] text-[#FAF8F5] flex items-center justify-center font-serif text-sm font-bold shadow-xs border border-[#C5A059]">
                BB
              </div>
              <div>
                <h1 className="font-serif text-lg font-bold tracking-tight text-[#143024] leading-tight">
                  The Botanical Bakehouse
                </h1>
                <p className="text-[11px] text-[#786D5E] font-serif italic">
                  Artisan Bakery & All-Day Greenhouse Cafe
                </p>
              </div>
            </div>

            {/* Search quick button */}
            <button
              onClick={() => {
                if (view !== "menu") navigate("menu")
                document.getElementById("menu-search-input")?.focus()
              }}
              className="size-9 rounded-full bg-[#F3EDE2] border border-[#DFD5C4] flex items-center justify-center text-[#1A382B] active:scale-95"
              aria-label="Search items"
            >
              <Search className="size-4 text-[#1A382B]" />
            </button>
          </div>

          {/* Clean Segmented Navigation Tabstrip */}
          <nav className="mt-2.5 flex items-center justify-between text-xs font-serif border-t border-[#ECE5DA] pt-2 px-1">
            {[
              { id: "home", label: "Home" },
              { id: "menu", label: "Menu" },
              { id: "offers", label: "Deals" },
              { id: "reviews", label: "Reviews" },
              { id: "orders", label: `Tray ${totalCount > 0 ? `(${totalCount})` : ""}` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => navigate(tab.id as Store4View)}
                className={cn(
                  "pb-1 tracking-wide transition-all shrink-0 relative",
                  view === tab.id
                    ? "font-bold text-[#143024]"
                    : "text-[#708075] hover:text-[#143024]"
                )}
              >
                {tab.label}
                {view === tab.id && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#143024] rounded-full" />
                )}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* 2. MAIN VIEW CONTENT */}
      {view === "home" && (
        <main className="mx-auto max-w-lg px-4 pt-4 space-y-5">
          {/* A. Hero Greenhouse Garden Banner */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#122A1F] via-[#1A382B] to-[#0D2118] text-[#FAF8F5] p-5 shadow-md border border-[#2B4E3E]">
            <div className="relative z-10 space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#C5A059]/20 border border-[#C5A059]/40 px-2.5 py-0.5 text-[10px] font-semibold text-[#EBD095]">
                <Sparkles className="size-3" />
                <span>Morning Batch Served Daily</span>
              </div>
              <h2 className="font-serif text-2xl font-bold tracking-tight text-[#FAF8F5] leading-snug">
                Handcrafted Bakes & Freshly Brewed Mornings
              </h2>
              <p className="text-xs text-[#C6D4CB] leading-relaxed max-w-xs">
                Slow-fermented sourdough, golden French-style butter pastries, and single-origin specialty roast.
              </p>

              <div className="pt-2 flex items-center gap-3">
                <button
                  onClick={() => navigate("menu")}
                  className="rounded-full bg-[#C5A059] px-4 py-2 text-xs font-serif font-bold text-[#122A1F] shadow-sm hover:bg-[#D4AF37] active:scale-95 transition-all flex items-center gap-1.5"
                >
                  <span>Explore Menu</span>
                  <ArrowRight className="size-3.5" />
                </button>
                <button
                  onClick={() => navigate("offers")}
                  className="rounded-full bg-white/10 px-3 py-2 text-xs font-serif font-medium text-white border border-white/20 active:scale-95 hover:bg-white/20 transition-all"
                >
                  Today&apos;s Combos
                </button>
              </div>
            </div>

            {/* Subtle background glow */}
            <div className="absolute -right-8 -bottom-8 size-40 rounded-full bg-[#C5A059]/15 blur-2xl pointer-events-none" />
          </div>

          {/* B. "Fresh From The Oven" Horizontal Swipe Carousel */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif text-sm font-bold text-[#143024]">
                  Fresh From The Oven
                </h3>
                <p className="text-[11px] text-[#6E7B73]">Baked in small batches throughout the day</p>
              </div>
              <button
                onClick={() => navigate("menu")}
                className="text-[11px] font-bold text-[#845E2A] hover:underline flex items-center gap-0.5"
              >
                <span>View All</span>
                <ChevronRight className="size-3" />
              </button>
            </div>

            {/* Horizontal Scroll Ribbon */}
            <div className="flex gap-3 overflow-x-auto pb-2 pt-1 no-scrollbar -mx-4 px-4 snap-x">
              {DISHES.filter((d) => d.category === "Bakery").map((item) => {
                const count = quantities[item.id] || 0
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedItem(item)}
                    className="shrink-0 w-44 rounded-xl border border-[#E8E0D2] bg-white p-2.5 shadow-2xs snap-start flex flex-col justify-between cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    <div>
                      <div className="relative aspect-4/3 w-full overflow-hidden rounded-lg bg-[#EFE9DF]">
                        <Image
                          src={item.image}
                          alt={item.name}
                          fill
                          sizes="176px"
                          className="object-cover"
                        />
                        <span className="absolute top-1.5 left-1.5 rounded-full bg-[#143024]/85 backdrop-blur-xs px-2 py-0.5 text-[9px] font-bold text-[#FAF8F5]">
                          {item.bakedTime || "Freshly Baked"}
                        </span>
                      </div>

                      <h4 className="font-serif text-xs font-bold text-[#143024] mt-2 line-clamp-1">
                        {item.name}
                      </h4>
                      <p className="text-[10px] text-[#6E7B73] line-clamp-2 mt-0.5 leading-snug">
                        {item.description}
                      </p>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-[#F2EDE4] flex items-center justify-between">
                      <span className="font-serif text-xs font-bold text-[#143024]">
                        {formatBDT(item.price)}
                      </span>

                      {count === 0 ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            updateQuantity(item.id, 1)
                          }}
                          className="rounded-full bg-[#143024] px-2.5 py-1 text-[10px] font-medium text-white hover:bg-[#1F4736] active:scale-95 transition-all flex items-center gap-1"
                        >
                          <Plus className="size-3" />
                          <span>Add</span>
                        </button>
                      ) : (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center rounded-full bg-[#F3EDE2] border border-[#DFD5C4] text-[10px] font-bold text-[#143024]"
                        >
                          <button
                            onClick={() => updateQuantity(item.id, -1)}
                            className="px-2 py-0.5 active:scale-90"
                          >
                            -
                          </button>
                          <span className="px-1">{count}</span>
                          <button
                            onClick={() => updateQuantity(item.id, 1)}
                            className="px-2 py-0.5 active:scale-90"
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
          </section>

          {/* C. Chef's Recommended Brunch Showcase */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif text-sm font-bold text-[#143024]">
                  All-Day Brunch Favorites
                </h3>
                <p className="text-[11px] text-[#6E7B73]">Served with garden greens & artisan bread</p>
              </div>
            </div>

            {/* Horizontal Gastronomy Cards */}
            <div className="space-y-2.5">
              {DISHES.filter((d) => d.category === "Brunch").map((item) => {
                const count = quantities[item.id] || 0
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedItem(item)}
                    className="flex gap-3 rounded-xl border border-[#E8E0D2] bg-white p-3 shadow-2xs active:scale-[0.99] transition-transform cursor-pointer"
                  >
                    {/* Left Food Photo */}
                    <div className="relative size-22 shrink-0 overflow-hidden rounded-lg bg-[#EFE9DF]">
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        sizes="88px"
                        className="object-cover"
                      />
                      {item.dietary && (
                        <span className="absolute bottom-1 left-1 rounded-full bg-[#143024]/90 px-1.5 py-0.5 text-[8px] font-medium text-[#FAF8F5]">
                          {item.dietary}
                        </span>
                      )}
                    </div>

                    {/* Right Details */}
                    <div className="flex flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-1">
                          <h4 className="font-serif text-xs font-bold text-[#143024] leading-snug">
                            {item.name}
                          </h4>
                          <span className="font-serif text-xs font-bold text-[#143024] shrink-0">
                            {formatBDT(item.price)}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#6E7B73] mt-1 leading-snug line-clamp-2">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-2 flex items-center justify-between pt-1 border-t border-[#F2EDE4]">
                        <span className="text-[9px] text-[#845E2A] font-medium">
                          {item.bakedTime || "Fresh Preparation"}
                        </span>

                        {count === 0 ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              updateQuantity(item.id, 1)
                            }}
                            className="rounded-full bg-[#143024] px-3 py-1 text-[10px] font-medium text-white hover:bg-[#1F4736] active:scale-95 transition-all"
                          >
                            Add to Tray +
                          </button>
                        ) : (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center rounded-full bg-[#F3EDE2] border border-[#DFD5C4] text-[10px] font-bold text-[#143024]"
                          >
                            <button
                              onClick={() => updateQuantity(item.id, -1)}
                              className="px-2 py-0.5 active:scale-90"
                            >
                              -
                            </button>
                            <span className="px-1.5">{count}</span>
                            <button
                              onClick={() => updateQuantity(item.id, 1)}
                              className="px-2 py-0.5 active:scale-90"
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
          </section>

          {/* D. Quick Service Cards Row */}
          <section className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              onClick={() => navigate("offers")}
              className="rounded-xl border border-[#E8E0D2] bg-white p-3.5 text-left shadow-2xs hover:border-[#C5A059] active:scale-98 transition-all"
            >
              <Tag className="size-5 text-[#845E2A] mb-1.5" />
              <h4 className="font-serif text-xs font-bold text-[#143024]">Daily Combos</h4>
              <p className="text-[10px] text-[#6E7B73] mt-0.5">Save up to ৳250 on breakfast sets</p>
            </button>

            <button
              onClick={() => navigate("reviews")}
              className="rounded-xl border border-[#E8E0D2] bg-white p-3.5 text-left shadow-2xs hover:border-[#C5A059] active:scale-98 transition-all"
            >
              <Star className="size-5 text-[#845E2A] mb-1.5 fill-[#845E2A]" />
              <h4 className="font-serif text-xs font-bold text-[#143024]">4.9 / 5.0 Rating</h4>
              <p className="text-[10px] text-[#6E7B73] mt-0.5">Based on 1,240 guest reviews</p>
            </button>
          </section>
        </main>
      )}

      {/* 3. MENU VIEW */}
      {view === "menu" && (
        <main className="mx-auto max-w-lg px-4 pt-3 space-y-4">
          {/* Search bar */}
          <div className="relative">
            <Search className="size-4 text-[#8C9B92] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="menu-search-input"
              type="text"
              placeholder="Search croissants, brunch, coffees..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-[#E5DDD0] bg-white py-2 pl-9 pr-8 text-xs text-[#143024] placeholder:text-[#9AA8A0] focus:border-[#143024] focus:outline-hidden shadow-2xs"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C9B92] hover:text-[#143024]"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {/* Category Tabs Ribbon */}
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar -mx-4 px-4">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon
              const isSelected = selectedCategory === cat.id
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1.5 text-xs font-serif font-medium transition-all flex items-center gap-1.5 border active:scale-95",
                    isSelected
                      ? "bg-[#143024] text-white border-[#143024] shadow-xs"
                      : "bg-white text-[#526359] border-[#E8E0D2] hover:bg-[#F7F3EC]"
                  )}
                >
                  <Icon className="size-3.5" />
                  <span>{cat.label}</span>
                </button>
              )
            })}
          </div>

          {/* Dietary Filter Ribbon */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar -mx-4 px-4">
            {DIETARY_FILTERS.map((d) => (
              <button
                key={d.id}
                onClick={() => setDietaryFilter(d.id)}
                className={cn(
                  "shrink-0 rounded-md px-2.5 py-1 text-[10px] font-medium transition-colors border",
                  dietaryFilter === d.id
                    ? "bg-[#F3EDE2] text-[#845E2A] border-[#D8C7B0] font-bold"
                    : "bg-transparent text-[#708075] border-transparent hover:text-[#143024]"
                )}
              >
                {d.label}
              </button>
            ))}
          </div>

          {/* Dishes Count & Header */}
          <div className="flex items-center justify-between text-[11px] text-[#6E7B73] pt-1">
            <span>Showing {filteredDishes.length} creations</span>
            <span className="text-[#845E2A] font-medium">Table 04 Service</span>
          </div>

          {/* Horizontal Gastronomy Cards List */}
          <div className="space-y-2.5">
            {filteredDishes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#DFD5C4] bg-white p-8 text-center">
                <p className="font-serif text-sm font-bold text-[#143024]">No items found</p>
                <p className="text-xs text-[#708075] mt-1">Try changing your search or dietary filter</p>
                <button
                  onClick={() => {
                    setSelectedCategory("all")
                    setDietaryFilter("all")
                    setSearchQuery("")
                  }}
                  className="mt-3 rounded-full bg-[#143024] px-3.5 py-1 text-xs font-serif font-medium text-white"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              filteredDishes.map((item) => {
                const count = quantities[item.id] || 0
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedItem(item)}
                    className="flex gap-3 rounded-xl border border-[#E8E0D2] bg-white p-3 shadow-2xs active:scale-[0.99] transition-transform cursor-pointer"
                  >
                    {/* Left Food Photo */}
                    <div className="relative size-22 shrink-0 overflow-hidden rounded-lg bg-[#EFE9DF]">
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        sizes="88px"
                        className="object-cover"
                      />
                      {item.dietary && (
                        <span className="absolute bottom-1 left-1 rounded-full bg-[#143024]/90 px-1.5 py-0.5 text-[8px] font-medium text-[#FAF8F5]">
                          {item.dietary}
                        </span>
                      )}
                    </div>

                    {/* Right Details */}
                    <div className="flex flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-1">
                          <h4 className="font-serif text-xs font-bold text-[#143024] leading-snug">
                            {item.name}
                          </h4>
                          <span className="font-serif text-xs font-bold text-[#143024] shrink-0">
                            {formatBDT(item.price)}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#6E7B73] mt-1 leading-snug line-clamp-2">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-2 flex items-center justify-between pt-1 border-t border-[#F2EDE4]">
                        <span className="text-[9px] text-[#845E2A] font-medium">
                          {item.bakedTime || "Fresh Preparation"}
                        </span>

                        {count === 0 ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              updateQuantity(item.id, 1)
                            }}
                            className="rounded-full bg-[#143024] px-3 py-1 text-[10px] font-medium text-white hover:bg-[#1F4736] active:scale-95 transition-all flex items-center gap-1"
                          >
                            <Plus className="size-3" />
                            <span>Add</span>
                          </button>
                        ) : (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center rounded-full bg-[#F3EDE2] border border-[#DFD5C4] text-[10px] font-bold text-[#143024]"
                          >
                            <button
                              onClick={() => updateQuantity(item.id, -1)}
                              className="px-2 py-0.5 active:scale-90"
                            >
                              -
                            </button>
                            <span className="px-1.5">{count}</span>
                            <button
                              onClick={() => updateQuantity(item.id, 1)}
                              className="px-2 py-0.5 active:scale-90"
                            >
                              +
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </main>
      )}

      {/* 4. ORDERS & TRAY VIEW */}
      {view === "orders" && (
        <main className="mx-auto max-w-lg px-4 pt-3 space-y-4">
          <div className="rounded-2xl border border-[#E8E0D2] bg-white p-4 shadow-sm">
            {/* Header Stamp */}
            <div className="flex items-center justify-between border-b border-[#ECE5DA] pb-3 gap-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#845E2A]">
                  Dine-In Order Slip
                </span>
                <h3 className="font-serif text-sm font-bold text-[#143024]">
                  Table 04 — Garden Terrace
                </h3>
              </div>
              <div className="shrink-0">
                <span className="rounded-full bg-[#F3EDE2] px-2.5 py-1 text-[10px] font-serif font-bold text-[#845E2A] whitespace-nowrap">
                  Active Guest Tray
                </span>
              </div>
            </div>

            {orderSent ? (
              /* Success Confirmation */
              <div className="py-8 text-center space-y-3">
                <div className="mx-auto size-12 rounded-full bg-[#E8EFE9] text-[#143024] flex items-center justify-center">
                  <Check className="size-6 stroke-[2.5]" />
                </div>
                <h4 className="font-serif text-base font-bold text-[#143024]">
                  Order Sent to Bakery Kitchen!
                </h4>
                <p className="text-xs text-[#6E7B73] max-w-xs mx-auto">
                  Our pastry chefs and baristas are preparing your items fresh for Table 04. Estimated prep: 12-15 mins.
                </p>
                <div className="pt-2">
                  <button
                    onClick={() => {
                      setOrderSent(false)
                      navigate("menu")
                    }}
                    className="rounded-full bg-[#143024] px-5 py-2 text-xs font-serif font-bold text-white shadow-sm"
                  >
                    Add More Items
                  </button>
                </div>
              </div>
            ) : cartItems.length === 0 ? (
              /* Empty Tray */
              <div className="py-10 text-center space-y-3">
                <div className="mx-auto size-12 rounded-full bg-[#F3EDE2] text-[#845E2A] flex items-center justify-center">
                  <ShoppingBag className="size-6" />
                </div>
                <h4 className="font-serif text-sm font-bold text-[#143024]">
                  Your Tray is Empty
                </h4>
                <p className="text-xs text-[#708075] max-w-xs mx-auto">
                  Browse our fresh morning bake and all-day brunch creations to fill your table tray.
                </p>
                <button
                  onClick={() => navigate("menu")}
                  className="rounded-full bg-[#143024] px-4 py-2 text-xs font-serif font-bold text-white shadow-sm"
                >
                  Explore Bakery Menu
                </button>
              </div>
            ) : (
              /* Filled Tray Items */
              <div className="space-y-4 pt-3">
                {/* Dining Mode Toggle */}
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F8F5EE] p-1 border border-[#EBE3D6]">
                  <button
                    onClick={() => setDiningMode("dine-in")}
                    className={cn(
                      "py-1.5 text-xs font-serif font-bold rounded-lg transition-all",
                      diningMode === "dine-in"
                        ? "bg-white text-[#143024] shadow-xs"
                        : "text-[#708075]"
                    )}
                  >
                    Dine-In (Table 04)
                  </button>
                  <button
                    onClick={() => setDiningMode("takeaway")}
                    className={cn(
                      "py-1.5 text-xs font-serif font-bold rounded-lg transition-all",
                      diningMode === "takeaway"
                        ? "bg-white text-[#143024] shadow-xs"
                        : "text-[#708075]"
                    )}
                  >
                    Bakery Gift Box (Takeaway)
                  </button>
                </div>

                {/* List of Ordered Dishes */}
                <div className="divide-y divide-[#F2EDE4] space-y-2">
                  {cartItems.map((it) => {
                    const count = quantities[it.id] || 0
                    return (
                      <div key={it.id} className="pt-2 flex items-center justify-between gap-2">
                        <div className="flex-1">
                          <h5 className="font-serif text-xs font-bold text-[#143024]">
                            {it.name}
                          </h5>
                          <span className="text-[10px] text-[#6E7B73]">
                            {formatBDT(it.price)} each
                          </span>
                        </div>

                        {/* Stepper */}
                        <div className="flex items-center rounded-full bg-[#F3EDE2] border border-[#DFD5C4] text-[10px] font-bold text-[#143024]">
                          <button
                            onClick={() => updateQuantity(it.id, -1)}
                            className="px-2 py-0.5 active:scale-90"
                          >
                            -
                          </button>
                          <span className="px-1.5">{count}</span>
                          <button
                            onClick={() => updateQuantity(it.id, 1)}
                            className="px-2 py-0.5 active:scale-90"
                          >
                            +
                          </button>
                        </div>

                        <span className="font-serif text-xs font-bold text-[#143024] min-w-14 text-right">
                          {formatBDT(it.price * count)}
                        </span>
                      </div>
                    )
                  })}
                </div>

                {/* Complimentary Bakery Spreads */}
                <div className="rounded-xl bg-[#FAF8F3] p-3 border border-[#EAE2D3] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#143024]">
                      Complimentary Spreads & Butter
                    </span>
                    <span className="text-[9px] text-[#845E2A] font-medium">Free with bakes</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {["Salted Farm Butter", "Wild Berry Jam", "Orange Marmalade"].map((extra) => {
                      const active = selectedExtras.includes(extra)
                      return (
                        <button
                          key={extra}
                          onClick={() => toggleExtra(extra)}
                          className={cn(
                            "rounded-full px-2.5 py-1 text-[10px] font-medium transition-all border",
                            active
                              ? "bg-[#143024] text-white border-[#143024]"
                              : "bg-white text-[#526359] border-[#DFD5C4]"
                          )}
                        >
                          {active ? `✓ ${extra}` : `+ ${extra}`}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Special Kitchen Request */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-[#526359] uppercase tracking-wider">
                    Kitchen Instructions (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Warm croissants, oat milk for coffee, no sugar..."
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                    className="w-full rounded-xl border border-[#E5DDD0] bg-[#FAF8F5] p-2 text-xs text-[#143024] placeholder:text-[#9AA8A0] focus:border-[#143024] focus:outline-hidden"
                  />
                </div>

                {/* Calculation Summary */}
                <div className="border-t border-[#ECE5DA] pt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#6E7B73]">
                    <span>Items Subtotal</span>
                    <span>{formatBDT(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#6E7B73]">
                    <span>Bakery Service (5%)</span>
                    <span>{formatBDT(serviceFee)}</span>
                  </div>
                  <div className="flex justify-between font-serif font-bold text-sm text-[#143024] pt-1 border-t border-[#F2EDE4]">
                    <span>Estimated Total</span>
                    <span>{formatBDT(grandTotal)}</span>
                  </div>
                </div>

                {/* Send Order Button */}
                <button
                  onClick={() => {
                    setOrderSent(true)
                    setQuantities({})
                  }}
                  className="w-full rounded-xl bg-[#143024] py-3 text-center text-xs font-serif font-bold text-white shadow-md hover:bg-[#1E4334] active:scale-[0.99] transition-all flex items-center justify-center gap-2"
                >
                  <Receipt className="size-4 text-[#C5A059]" />
                  <span>Send Order to Bakery Kitchen · {formatBDT(grandTotal)}</span>
                </button>
              </div>
            )}
          </div>
        </main>
      )}

      {/* 5. OFFERS VIEW */}
      {view === "offers" && (
        <main className="mx-auto max-w-lg px-4 pt-3 space-y-4">
          <div className="border-b border-[#ECE5DA] pb-2">
            <h3 className="font-serif text-base font-bold text-[#143024]">
              Morning Greenhouse Combos
            </h3>
            <p className="text-xs text-[#6E7B73]">Exclusive curated sets for Table 04 diners</p>
          </div>

          <div className="space-y-3">
            {/* Offer 1 */}
            <div className="rounded-2xl border border-[#E8E0D2] bg-white p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#F3EDE2] text-[#845E2A] px-2.5 py-0.5 text-[10px] font-serif font-bold">
                  MORNING SET #1
                </span>
                <span className="text-[11px] font-bold text-emerald-700">Save ৳90</span>
              </div>
              <h4 className="font-serif text-sm font-bold text-[#143024]">
                The Parisian Baker&apos;s Morning
              </h4>
              <p className="text-xs text-[#6E7B73] leading-relaxed">
                One Almond Cream Croissant + One Madagascar Vanilla Bean Latte + Farmhouse Butter & Jam.
              </p>
              <div className="flex items-center justify-between pt-2 border-t border-[#F2EDE4]">
                <div>
                  <span className="font-serif text-sm font-bold text-[#143024]">৳650</span>
                  <span className="text-xs text-[#9AA8A0] line-through ml-1.5">৳740</span>
                </div>
                <button
                  onClick={() => {
                    updateQuantity(401, 1)
                    updateQuantity(406, 1)
                    navigate("orders")
                  }}
                  className="rounded-full bg-[#143024] px-3 py-1 text-xs font-serif font-bold text-white active:scale-95"
                >
                  Order Combo +
                </button>
              </div>
            </div>

            {/* Offer 2 */}
            <div className="rounded-2xl border border-[#E8E0D2] bg-white p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#F3EDE2] text-[#845E2A] px-2.5 py-0.5 text-[10px] font-serif font-bold">
                  BRUNCH SET #2
                </span>
                <span className="text-[11px] font-bold text-emerald-700">Save ৳250</span>
              </div>
              <h4 className="font-serif text-sm font-bold text-[#143024]">
                Terrace Brunch for Two
              </h4>
              <p className="text-xs text-[#6E7B73] leading-relaxed">
                Truffle Brioche Melt + Avocado Poached Egg Toast + Two Specialty Coffees of your choice.
              </p>
              <div className="flex items-center justify-between pt-2 border-t border-[#F2EDE4]">
                <div>
                  <span className="font-serif text-sm font-bold text-[#143024]">৳1,750</span>
                  <span className="text-xs text-[#9AA8A0] line-through ml-1.5">৳2,050</span>
                </div>
                <button
                  onClick={() => {
                    updateQuantity(402, 1)
                    updateQuantity(403, 1)
                    navigate("orders")
                  }}
                  className="rounded-full bg-[#143024] px-3 py-1 text-xs font-serif font-bold text-white active:scale-95"
                >
                  Order Combo +
                </button>
              </div>
            </div>

            {/* Voucher card */}
            <div className="rounded-xl border border-dashed border-[#C5A059] bg-[#FAF7F0] p-3 text-center space-y-1">
              <span className="text-[10px] font-bold text-[#845E2A] uppercase tracking-wider">
                Table 04 Guest Voucher
              </span>
              <p className="font-mono text-sm font-bold text-[#143024]">TERRACE2026</p>
              <p className="text-[10px] text-[#708075]">
                Show code to your server for a complimentary baby canelé with any hot drink.
              </p>
            </div>
          </div>
        </main>
      )}

      {/* 6. REVIEWS VIEW */}
      {view === "reviews" && (
        <main className="mx-auto max-w-lg px-4 pt-3 space-y-4">
          {/* Average Rating Scorecard */}
          <div className="rounded-2xl border border-[#E8E0D2] bg-white p-4 shadow-2xs text-center space-y-1">
            <div className="flex items-center justify-center gap-1 text-[#845E2A]">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="size-4 fill-[#845E2A]" />
              ))}
            </div>
            <div className="font-serif text-3xl font-bold text-[#143024]">4.9</div>
            <p className="text-xs text-[#6E7B73]">Based on 1,240 verified diner reviews</p>
            <div className="pt-2 flex justify-center gap-4 text-[10px] text-[#526359] border-t border-[#F2EDE4]">
              <span>Food: 4.9 ★</span>
              <span>Bakery: 5.0 ★</span>
              <span>Ambiance: 4.8 ★</span>
            </div>
          </div>

          {/* Customer Reviews List */}
          <div className="space-y-2.5">
            {[
              {
                author: "Sophia Rahman",
                date: "Yesterday",
                dish: "Truffle Brioche Melt",
                text: "The truffle brioche melt here is exceptional. Crispy on the exterior, rich melted Gruyère inside, and the greenhouse terrace atmosphere is lovely.",
                rating: 5,
              },
              {
                author: "David Chen",
                date: "3 days ago",
                dish: "Almond Cream Croissant",
                text: "Legitimately the flakiest almond croissant in Dhaka. It arrives warm and you can taste real French butter throughout the layers.",
                rating: 5,
              },
              {
                author: "Anika Ahmed",
                date: "Last week",
                dish: "Madagascar Vanilla Bean Latte",
                text: "The vanilla bean latte isn't overly sweet—you can actually see real vanilla specks. Perfect morning spot.",
                rating: 5,
              },
            ].map((rev, i) => (
              <div
                key={i}
                className="rounded-xl border border-[#E8E0D2] bg-white p-3 shadow-2xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h5 className="font-serif text-xs font-bold text-[#143024]">
                      {rev.author}
                    </h5>
                    <span className="text-[9px] text-[#845E2A] font-medium">
                      Ordered {rev.dish}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#9AA8A0]">{rev.date}</span>
                </div>
                <p className="text-xs text-[#4E5B53] leading-relaxed">{rev.text}</p>
              </div>
            ))}
          </div>
        </main>
      )}

      {/* 7. FLOATING MOBILE BOTTOM NAVIGATION DOCK */}
      <nav className="fixed bottom-3 left-4 right-4 z-40">
        <div className="mx-auto flex max-w-lg items-center justify-between rounded-2xl bg-[#122A1F]/95 backdrop-blur-md px-4 py-2.5 text-[#FAF8F5] shadow-xl border border-[#264A38]">
          <div className="flex items-center gap-3 font-serif text-xs">
            <button
              onClick={() => navigate("menu")}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors active:scale-95",
                view === "menu" ? "bg-white/20 text-[#FAF8F5] font-bold" : "text-[#B4C2BA] hover:text-white"
              )}
            >
              <Croissant className="size-3.5 text-[#C5A059]" />
              <span>Menu</span>
            </button>

            <button
              onClick={() => navigate("offers")}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors active:scale-95",
                view === "offers" ? "bg-white/20 text-[#FAF8F5] font-bold" : "text-[#B4C2BA] hover:text-white"
              )}
            >
              <Tag className="size-3.5 text-[#C5A059]" />
              <span>Deals</span>
            </button>
          </div>

          {/* Right Basket Action Button */}
          <button
            onClick={() => navigate("orders")}
            className={cn(
              "flex items-center gap-2 rounded-full px-4 py-1.5 font-serif text-xs font-bold transition-all active:scale-95 shadow-sm",
              totalCount > 0
                ? "bg-[#C5A059] text-[#122A1F] hover:bg-[#D4AF37]"
                : "bg-white/10 text-[#C6D4CB] hover:bg-white/20"
            )}
          >
            <ShoppingBag className="size-3.5" />
            <span>
              {totalCount > 0 ? `Tray (${totalCount} · ${formatBDT(subtotal)})` : "View Tray"}
            </span>
          </button>
        </div>
      </nav>

      {/* 8. DISH TASTING NOTES MODAL */}
      {selectedItem && (
        <div
          onClick={() => setSelectedItem(null)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-2xs p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-white p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto"
          >
            {/* Modal Image Banner */}
            <div className="relative aspect-16/9 w-full overflow-hidden rounded-xl bg-[#EFE9DF]">
              <Image
                src={selectedItem.image}
                alt={selectedItem.name}
                fill
                sizes="(max-width: 768px) 100vw, 500px"
                className="object-cover"
              />
              <button
                onClick={() => setSelectedItem(null)}
                className="absolute top-2 right-2 size-8 rounded-full bg-black/60 text-white flex items-center justify-center active:scale-90"
              >
                <X className="size-4" />
              </button>
              {selectedItem.bakedTime && (
                <span className="absolute bottom-2 left-2 rounded-full bg-[#143024]/90 px-2.5 py-0.5 text-[10px] font-bold text-white">
                  {selectedItem.bakedTime}
                </span>
              )}
            </div>

            {/* Dish Header */}
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-serif text-lg font-bold text-[#143024]">
                  {selectedItem.name}
                </h3>
                <span className="font-serif text-base font-bold text-[#143024] shrink-0">
                  {formatBDT(selectedItem.price)}
                </span>
              </div>
              <p className="text-xs text-[#526359] mt-1.5 leading-relaxed">
                {selectedItem.description}
              </p>
            </div>

            {/* Pairing Note */}
            {selectedItem.pairing && (
              <div className="rounded-xl bg-[#FAF7F0] p-3 border border-[#EAE2D3] flex items-center gap-2.5">
                <Coffee className="size-4 text-[#845E2A] shrink-0" />
                <p className="text-[11px] text-[#786D5E] font-serif italic">
                  {selectedItem.pairing}
                </p>
              </div>
            )}

            {/* Ingredients & Allergens */}
            <div className="space-y-2 border-t border-[#F2EDE4] pt-3 text-xs">
              {selectedItem.ingredients && (
                <div>
                  <span className="font-bold text-[#143024]">Ingredients: </span>
                  <span className="text-[#6E7B73]">{selectedItem.ingredients.join(", ")}</span>
                </div>
              )}
              {selectedItem.allergens && (
                <div>
                  <span className="font-bold text-[#143024]">Allergen Notice: </span>
                  <span className="text-[#845E2A]">{selectedItem.allergens}</span>
                </div>
              )}
            </div>

            {/* Modal Bottom Add Bar */}
            <div className="border-t border-[#F2EDE4] pt-3 flex items-center justify-between gap-3">
              <div className="flex items-center rounded-full bg-[#F3EDE2] border border-[#DFD5C4] text-xs font-bold text-[#143024]">
                <button
                  onClick={() => updateQuantity(selectedItem.id, -1)}
                  className="px-3 py-1.5 active:scale-90"
                >
                  -
                </button>
                <span className="px-2 min-w-6 text-center">
                  {quantities[selectedItem.id] || 0}
                </span>
                <button
                  onClick={() => updateQuantity(selectedItem.id, 1)}
                  className="px-3 py-1.5 active:scale-90"
                >
                  +
                </button>
              </div>

              <button
                onClick={() => {
                  if ((quantities[selectedItem.id] || 0) === 0) {
                    updateQuantity(selectedItem.id, 1)
                  }
                  setSelectedItem(null)
                }}
                className="flex-1 rounded-xl bg-[#143024] py-2.5 text-center text-xs font-serif font-bold text-white hover:bg-[#1E4334] active:scale-98 transition-all"
              >
                {(quantities[selectedItem.id] || 0) > 0 ? "Done" : `Add to Tray · ${formatBDT(selectedItem.price)}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. WI-FI DETAILS POPUP */}
      {wifiModalOpen && (
        <div
          onClick={() => setWifiModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs px-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl bg-white p-5 shadow-2xl border border-[#E8E0D2] text-center font-serif space-y-3"
          >
            <div className="flex justify-end">
              <button
                onClick={() => setWifiModalOpen(false)}
                className="size-7 rounded-full bg-[#F3EDE2] text-[#708075] flex items-center justify-center active:scale-90"
              >
                <X className="size-3.5" />
              </button>
            </div>

            <div className="size-10 rounded-full bg-[#E8EFE9] text-[#143024] flex items-center justify-center mx-auto">
              <Wifi className="size-5" />
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#143024]">Guest Wi-Fi Network</h3>
              <p className="text-[11px] text-[#6E7B73] mt-0.5">Complimentary High-Speed Internet</p>
            </div>

            <div className="rounded-xl bg-[#FAF7F0] p-3 text-xs font-mono text-[#143024] border border-[#EBE3D6] space-y-1">
              <div className="text-[10px] text-[#786D5E]">Network (SSID):</div>
              <div className="font-bold">BotanicalGuest</div>
              <div className="text-[10px] text-[#786D5E] pt-1">Password:</div>
              <div className="font-bold text-sm text-[#845E2A]">freshroast2026</div>
            </div>

            <button
              onClick={copyWifiPassword}
              className={cn(
                "w-full rounded-xl py-2 text-xs font-serif font-bold transition-all flex items-center justify-center gap-1.5 active:scale-95",
                copiedWifi
                  ? "bg-emerald-700 text-white"
                  : "bg-[#143024] text-white hover:bg-[#1E4334]"
              )}
            >
              {copiedWifi ? (
                <>
                  <Check className="size-3.5" />
                  <span>Password Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="size-3.5" />
                  <span>Copy Wi-Fi Password</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
