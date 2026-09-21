"use client"

import Image from "next/image"
import { useRouter } from "next/navigation"
import { useGSAP } from "@gsap/react"
import { gsap } from "gsap"
import {
  ArrowRight,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  Flame,
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Star,
  Wifi,
  X,
} from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

gsap.registerPlugin(useGSAP)

export type Store3View = "home" | "menu" | "orders" | "offers" | "reviews"

interface TacoDish {
  id: number
  name: string
  subtitle: string
  category: "Tacos" | "Bowls" | "Quesadillas" | "Sides" | "Drinks"
  price: number
  rating: number
  prepTime: string
  heat: "Mild" | "Medium" | "Spicy"
  image: string
  shortDesc: string
  ingredients: string[]
  tortilla?: string
  badge?: string
  calories?: string
}

const CATEGORIES = [
  { id: "All", label: "All Items", icon: "✨" },
  { id: "Tacos", label: "Tacos", icon: "🌮" },
  { id: "Bowls", label: "Rice Bowls", icon: "🌯" },
  { id: "Quesadillas", label: "Quesadillas", icon: "🧀" },
  { id: "Sides", label: "Chips & Dips", icon: "🥑" },
  { id: "Drinks", label: "Iced Drinks", icon: "🍹" },
]

const HEAT_LEVELS = [
  { id: "All", label: "All", icon: "✨" },
  { id: "Mild", label: "Mild", icon: "🌿" },
  { id: "Medium", label: "Medium", icon: "🌶️" },
  { id: "Spicy", label: "Spicy", icon: "🔥" },
]

const TACO_ITEMS: TacoDish[] = [
  {
    id: 301,
    name: "Birria Beef Tacos (3 pcs)",
    subtitle: "Slow-cooked beef with rich dipping broth",
    category: "Tacos",
    price: 690,
    rating: 4.9,
    prepTime: "12m",
    heat: "Medium",
    image: "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=900&q=85",
    shortDesc: "Crisp grilled corn tortillas with braised beef, melted cheese, and dipping broth.",
    ingredients: ["Braised Beef", "Melted Cheese", "Dipping Broth"],
    tortilla: "Grilled Corn",
    badge: "Chef Special",
    calories: "580 kcal",
  },
  {
    id: 302,
    name: "Roasted Pork Tacos (3 pcs)",
    subtitle: "Spit-roasted pork with grilled pineapple",
    category: "Tacos",
    price: 580,
    rating: 4.8,
    prepTime: "10m",
    heat: "Mild",
    image: "https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?auto=format&fit=crop&w=900&q=85",
    shortDesc: "Tender roasted pork slices with sweet pineapple and green salsa.",
    ingredients: ["Roasted Pork", "Pineapple", "Green Salsa"],
    tortilla: "Soft Corn",
    badge: "Top Seller",
    calories: "490 kcal",
  },
  {
    id: 303,
    name: "Grilled Steak Tacos (3 pcs)",
    subtitle: "Charred flank steak with fresh guacamole",
    category: "Tacos",
    price: 640,
    rating: 4.9,
    prepTime: "11m",
    heat: "Spicy",
    image: "https://images.unsplash.com/photo-1543339308-43e59d6b73a6?auto=format&fit=crop&w=900&q=85",
    shortDesc: "Grilled flank steak strips with guacamole and pepper salsa.",
    ingredients: ["Flank Steak", "Guacamole", "Pepper Salsa"],
    tortilla: "Grilled Corn",
    badge: "Spicy Pick",
    calories: "530 kcal",
  },
  {
    id: 304,
    name: "Crispy Baja Fish Tacos (2 pcs)",
    subtitle: "Golden battered sea bass with purple slaw",
    category: "Tacos",
    price: 620,
    rating: 4.8,
    prepTime: "12m",
    heat: "Medium",
    image: "https://images.unsplash.com/photo-1599974579688-8dbdd335c77f?auto=format&fit=crop&w=900&q=85",
    shortDesc: "Golden battered sea bass with chipotle crema and lime.",
    ingredients: ["Crispy Fish", "Purple Slaw", "Chipotle Crema"],
    tortilla: "Flour Tortilla",
    badge: "Seafood",
    calories: "460 kcal",
  },
  {
    id: 305,
    name: "Grilled Steak Rice Bowl",
    subtitle: "Cilantro-lime rice & black beans",
    category: "Bowls",
    price: 760,
    rating: 4.9,
    prepTime: "14m",
    heat: "Medium",
    image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=85",
    shortDesc: "Flank steak over cilantro rice, black beans, charred corn, and avocado.",
    ingredients: ["Flank Steak", "Cilantro Rice", "Black Beans"],
    badge: "Hearty",
    calories: "670 kcal",
  },
  {
    id: 306,
    name: "Tender Pork Rice Bowl",
    subtitle: "Citrus slow-cooked pork with beans",
    category: "Bowls",
    price: 720,
    rating: 4.7,
    prepTime: "12m",
    heat: "Mild",
    image: "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=900&q=85",
    shortDesc: "Slow-cooked pork with pinto beans, red rice, and cheese.",
    ingredients: ["Tender Pork", "Pinto Beans", "Red Rice"],
    calories: "640 kcal",
  },
  {
    id: 307,
    name: "Smoky Chicken Quesadilla",
    subtitle: "Seasoned chicken & melted cheese",
    category: "Quesadillas",
    price: 540,
    rating: 4.8,
    prepTime: "10m",
    heat: "Medium",
    image: "https://images.unsplash.com/photo-1618040996337-56904b7850b9?auto=format&fit=crop&w=900&q=85",
    shortDesc: "Toasted flour tortilla with chipotle chicken and melted cheese.",
    ingredients: ["Seasoned Chicken", "Melted Cheese", "Poblanos"],
    tortilla: "Large Flour",
    calories: "590 kcal",
  },
  {
    id: 308,
    name: "Fresh Guacamole & Chips",
    subtitle: "Mashed avocados with warm corn chips",
    category: "Sides",
    price: 390,
    rating: 4.9,
    prepTime: "5m",
    heat: "Mild",
    image: "https://images.unsplash.com/photo-1541544741938-0af808871cc0?auto=format&fit=crop&w=900&q=85",
    shortDesc: "Hand-mashed avocados with lime, cilantro, and warm chips.",
    ingredients: ["Fresh Avocado", "Lime", "Warm Chips"],
    badge: "Vegetarian",
    calories: "320 kcal",
  },
  {
    id: 309,
    name: "Loaded Cheese Nachos",
    subtitle: "Warm tortilla chips with white cheese",
    category: "Sides",
    price: 520,
    rating: 4.8,
    prepTime: "8m",
    heat: "Medium",
    image: "https://images.unsplash.com/photo-1513456852971-30c0b8199d4d?auto=format&fit=crop&w=900&q=85",
    shortDesc: "Crisp chips with queso sauce, black beans, and peppers.",
    ingredients: ["Tortilla Chips", "Queso Sauce", "Black Beans"],
    calories: "620 kcal",
  },
  {
    id: 310,
    name: "Cinnamon Churros (4 pcs)",
    subtitle: "Hot churros with caramel dip",
    category: "Sides",
    price: 340,
    rating: 4.9,
    prepTime: "6m",
    heat: "Mild",
    image: "https://images.unsplash.com/photo-1624300629298-e9de39c13be5?auto=format&fit=crop&w=900&q=85",
    shortDesc: "Crispy fried pastry dusted in cinnamon sugar with caramel sauce.",
    ingredients: ["Cinnamon Pastry", "Caramel Dip"],
    badge: "Dessert",
    calories: "380 kcal",
  },
  {
    id: 311,
    name: "Iced Hibiscus Tea",
    subtitle: "Cold brewed hibiscus with lime",
    category: "Drinks",
    price: 240,
    rating: 4.9,
    prepTime: "3m",
    heat: "Mild",
    image: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=900&q=85",
    shortDesc: "Brewed hibiscus flowers with lime and crushed ice.",
    ingredients: ["Hibiscus", "Lime", "Fresh Mint"],
    badge: "Chilled",
    calories: "95 kcal",
  },
  {
    id: 312,
    name: "Spiced Sweet Rice Milk",
    subtitle: "Creamy rice drink with cinnamon",
    category: "Drinks",
    price: 260,
    rating: 4.8,
    prepTime: "3m",
    heat: "Mild",
    image: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=900&q=85",
    shortDesc: "House-made sweet rice milk with vanilla and cinnamon.",
    ingredients: ["Rice Milk", "Cinnamon", "Vanilla"],
    badge: "Refreshing",
    calories: "160 kcal",
  },
]

const money = (val: number) => `৳${val.toLocaleString("en-BD")}`

export default function StoreThree({ view = "home" }: { view?: Store3View }) {
  const router = useRouter()
  const [activeCategory, setActiveCategory] = useState("All")
  const [activeHeat, setActiveHeat] = useState("All")
  const [searchQuery, setSearchQuery] = useState("")
  const [quantities, setQuantities] = useState<Record<number, number>>({})
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false)
  const [wifiModalOpen, setWifiModalOpen] = useState(false)
  const [selectedDish, setSelectedDish] = useState<TacoDish | null>(null)
  const [serviceAlert, setServiceAlert] = useState(false)
  const [heroIndex, setHeroIndex] = useState(0)

  // Condiments toggles for Table 09 order ticket
  const [freeLime, setFreeLime] = useState(true)
  const [freeGreenSalsa, setFreeGreenSalsa] = useState(true)
  const [freePickledOnion, setFreePickledOnion] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const isLoadedRef = useRef(false)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("fuego-table-cart")
      if (saved) setQuantities(JSON.parse(saved))
    } catch {}
    isLoadedRef.current = true
  }, [])

  useEffect(() => {
    if (!isLoadedRef.current) return
    window.localStorage.setItem("fuego-table-cart", JSON.stringify(quantities))
  }, [quantities])

  const navigate = (v: Store3View) => {
    const routeMap: Record<Store3View, string> = {
      home: "/store3",
      menu: "/store3/menu",
      orders: "/store3/orders",
      offers: "/store3/offers",
      reviews: "/store3/reviews",
    }
    router.push(routeMap[v])
  }

  const updateQuantity = (id: number, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0, (prev[id] || 0) + delta)
      return { ...prev, [id]: next }
    })
  }

  const cartItems = useMemo(() => {
    return TACO_ITEMS.filter((item) => (quantities[item.id] || 0) > 0)
  }, [quantities])

  const cartCount = cartItems.reduce((acc, it) => acc + quantities[it.id], 0)
  const cartSubtotal = cartItems.reduce((acc, it) => acc + it.price * quantities[it.id], 0)
  const serviceCharge = Math.round(cartSubtotal * 0.05)
  const cartTotal = cartSubtotal + serviceCharge

  const filteredItems = useMemo(() => {
    return TACO_ITEMS.filter((item) => {
      const matchesCategory = activeCategory === "All" || item.category === activeCategory
      const matchesHeat = activeHeat === "All" || item.heat === activeHeat
      const matchesSearch =
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.subtitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.shortDesc.toLowerCase().includes(searchQuery.toLowerCase())
      return matchesCategory && matchesHeat && matchesSearch
    })
  }, [activeCategory, activeHeat, searchQuery])

  const heroDishes = useMemo(() => TACO_ITEMS.filter((it) => it.badge), [])
  const currentHero = heroDishes[heroIndex] || TACO_ITEMS[0]

  useGSAP(
    () => {
      gsap.from(".poster-card", {
        y: 16,
        opacity: 0,
        stagger: 0.03,
        duration: 0.35,
        ease: "power2.out",
        clearProps: "all",
      })
    },
    { scope: containerRef, dependencies: [view, activeCategory, activeHeat, searchQuery] }
  )

  const callWaiter = () => {
    setServiceAlert(true)
    setTimeout(() => setServiceAlert(false), 3000)
  }

  return (
    <div
      ref={containerRef}
      className="min-h-screen w-full bg-[#faf6f0] text-[#1f1511] font-sans antialiased pb-24 selection:bg-[#b83d18] selection:text-white overflow-x-hidden"
    >
      {/* 1. MOBILE-OPTIMIZED HEADER */}
      <header className="sticky top-0 z-40 bg-[#943013] text-white shadow-md border-b-2 border-[#76230c] w-full max-w-full overflow-hidden">
        {/* Status Ticker Bar */}
        <div className="bg-[#78240a] px-3 py-1 text-white text-[10px] flex items-center justify-between font-bold border-b border-[#8c2e11] w-full">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="size-2 rounded-full bg-[#f59e0b] animate-pulse shrink-0" />
            <span className="text-[#fce4d6] uppercase tracking-wider font-extrabold truncate">
              Live Grill · Made to Order
            </span>
          </div>
          <span className="font-mono text-[#ffd0ba] bg-[#601905] px-1.5 py-0.2 rounded text-[9px] font-black tracking-wider shrink-0 ml-2">
            TABLE 09
          </span>
        </div>

        {/* Brand & Action Bar */}
        <div className="flex items-center justify-between px-3 py-2 w-full">
          <button onClick={() => navigate("home")} className="flex items-center gap-2 text-left min-w-0 flex-1">
            <div className="flex size-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#f59e0b] to-[#ea580c] text-white shadow-xs font-black text-base border border-white/20 shrink-0">
              🌮
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <h1 className="text-xs font-black tracking-wide uppercase text-white leading-none truncate">
                  Casa Fuego
                </h1>
                <span className="text-[8px] text-[#fcd4b8] font-bold bg-white/15 px-1 py-0.2 rounded shrink-0">
                  Dine-In
                </span>
              </div>
              <p className="text-[9px] text-[#fcd4b8] font-medium truncate mt-0.5">
                Artisanal Tacos & Grills
              </p>
            </div>
          </button>

          {/* Quick Actions */}
          <div className="flex items-center gap-1.5 shrink-0 ml-2">
            <button
              onClick={() => setWifiModalOpen(true)}
              className="flex h-7 items-center gap-1 rounded-lg bg-white/15 px-2 text-[10px] font-bold text-white hover:bg-white/25 transition-colors"
            >
              <Wifi className="size-3 text-[#fcd4b8]" />
              <span>Wi-Fi</span>
            </button>

            <button
              onClick={callWaiter}
              className={cn(
                "flex size-7 items-center justify-center rounded-lg transition-all",
                serviceAlert ? "bg-[#16a34a] text-white" : "bg-white/15 text-white hover:bg-white/25"
              )}
              title="Call Waiter"
            >
              <Bell className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Horizontal Navigation Strip (Smoothly scrollable, zero cut-off) */}
        <div className="w-full overflow-x-auto no-scrollbar bg-[#84270d] border-t border-white/10">
          <div className="flex gap-1 px-3 py-1.5 min-w-max">
            {[
              { id: "home", label: "Home", icon: "🏛️" },
              { id: "menu", label: "Menu", icon: "🌮" },
              { id: "orders", label: `Tray (${cartCount})`, icon: "🧾" },
              { id: "offers", label: "Offers", icon: "🔥" },
              { id: "reviews", label: "Reviews", icon: "⭐" },
            ].map((tab) => {
              const active = view === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => navigate(tab.id as Store3View)}
                  className={cn(
                    "shrink-0 flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-black uppercase tracking-wider transition-all",
                    active
                      ? "bg-[#f59e0b] text-[#601905] shadow-xs"
                      : "text-white/75 hover:text-white"
                  )}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      </header>

      {/* Waiter Alert Banner */}
      {serviceAlert && (
        <div className="bg-[#15803d] text-white text-xs py-1.5 px-3 text-center font-bold flex items-center justify-center gap-1.5">
          <Check className="size-3.5" />
          <span>Waiter notified for Table 09. Staff on the way!</span>
        </div>
      )}

      {/* 2. MAIN CONTENT AREA (Constrained for mobile perfection) */}
      <main className="w-full max-w-[420px] mx-auto px-3 pt-3">
        {/* ===================== VIEW 1: HOME ===================== */}
        {view === "home" && (
          <div className="space-y-3.5">
            {/* HERO SHOWCASE CARD */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#943013] via-[#7d240a] to-[#591705] text-white p-3.5 shadow-md border border-[#b83d18]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 rounded-md bg-[#f59e0b] px-2 py-0.5 text-[9px] font-black text-[#591705] uppercase tracking-wider">
                  <Flame className="size-2.5 fill-current" />
                  <span>{currentHero.badge}</span>
                </span>
                <span className="text-[10px] font-bold text-[#fcd4b8]">
                  {heroIndex + 1} / {heroDishes.length}
                </span>
              </div>

              <div className="mt-2.5 flex items-center gap-2.5">
                <div className="flex-1 min-w-0">
                  <h2 className="text-base font-black tracking-tight leading-tight truncate text-white">
                    {currentHero.name}
                  </h2>
                  <p className="text-[10px] text-[#ffd0ba] line-clamp-2 mt-0.5 leading-snug">
                    {currentHero.shortDesc}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-sm font-black text-[#f59e0b]">
                      {money(currentHero.price)}
                    </span>
                    <button
                      onClick={() => updateQuantity(currentHero.id, 1)}
                      className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-black text-[#943013] shadow-xs hover:bg-[#fff2eb] flex items-center gap-1 transition-all"
                    >
                      <Plus className="size-3" />
                      <span>Add to Table</span>
                    </button>
                  </div>
                </div>

                <div className="relative size-20 rounded-xl overflow-hidden border border-white/20 shadow-md shrink-0 bg-[#faece4]">
                  <Image
                    src={currentHero.image}
                    alt={currentHero.name}
                    fill
                    className="object-cover"
                  />
                </div>
              </div>

              {/* Slider Controls */}
              <div className="mt-2.5 flex items-center justify-between border-t border-white/15 pt-2 text-[10px]">
                <button
                  onClick={() =>
                    setHeroIndex((prev) => (prev > 0 ? prev - 1 : heroDishes.length - 1))
                  }
                  className="flex items-center gap-0.5 font-bold text-[#fcd4b8] hover:text-white"
                >
                  <ChevronLeft className="size-3" />
                  <span>Prev</span>
                </button>

                <div className="flex gap-1">
                  {heroDishes.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setHeroIndex(i)}
                      className={cn(
                        "h-1 rounded-full transition-all",
                        heroIndex === i ? "w-4 bg-[#f59e0b]" : "w-1.5 bg-white/30"
                      )}
                    />
                  ))}
                </div>

                <button
                  onClick={() =>
                    setHeroIndex((prev) => (prev < heroDishes.length - 1 ? prev + 1 : 0))
                  }
                  className="flex items-center gap-0.5 font-bold text-[#fcd4b8] hover:text-white"
                >
                  <span>Next</span>
                  <ChevronRight className="size-3" />
                </button>
              </div>
            </div>

            {/* QUICK 3 MINI BADGES */}
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-xl bg-white border border-[#ebd5c8] p-2 shadow-2xs">
                <span className="text-sm">🔥</span>
                <h3 className="font-black text-[11px] text-[#1f1511] mt-0.5 leading-tight">
                  Tortillas
                </h3>
                <p className="text-[9px] text-[#78594d]">Made daily</p>
              </div>

              <div className="rounded-xl bg-white border border-[#ebd5c8] p-2 shadow-2xs">
                <span className="text-sm">🥑</span>
                <h3 className="font-black text-[11px] text-[#1f1511] mt-0.5 leading-tight">
                  Guacamole
                </h3>
                <p className="text-[9px] text-[#78594d]">Fresh Hass</p>
              </div>

              <div className="rounded-xl bg-white border border-[#ebd5c8] p-2 shadow-2xs">
                <span className="text-sm">⚡</span>
                <h3 className="font-black text-[11px] text-[#1f1511] mt-0.5 leading-tight">
                  Table 09
                </h3>
                <p className="text-[9px] text-[#78594d]">Direct tab</p>
              </div>
            </div>

            {/* CHEF'S TOP RECOMMENDATIONS (2-COLUMN POSTER CARDS) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#943013]">
                    Featured Dishes
                  </h3>
                  <p className="text-[9px] text-[#78594d]">Chef recommended for Table 09</p>
                </div>
                <button
                  onClick={() => navigate("menu")}
                  className="text-xs font-black text-[#943013] hover:underline flex items-center gap-0.5"
                >
                  <span>All Dishes</span>
                  <ArrowRight className="size-3" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {TACO_ITEMS.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedDish(item)}
                    className="poster-card cursor-pointer rounded-xl border border-[#ebd5c8] bg-white p-2 shadow-2xs hover:border-[#b83d18] transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-4/3 w-full rounded-lg overflow-hidden bg-[#faece4]">
                        <Image
                          src={item.image}
                          alt={item.name}
                          fill
                          className="object-cover"
                        />
                        <span className="absolute top-1 left-1 rounded bg-[#943013] px-1.5 py-0.2 text-[8px] font-black text-white">
                          {item.heat === "Spicy" ? "🔥 Spicy" : item.heat === "Medium" ? "🌶️ Med" : "🌿 Mild"}
                        </span>
                        <span className="absolute bottom-1 right-1 rounded bg-black/60 px-1 py-0.2 text-[8px] font-bold text-white">
                          {item.prepTime}
                        </span>
                      </div>

                      <div className="mt-1.5">
                        <h4 className="text-[11px] font-black text-[#1f1511] leading-tight truncate">
                          {item.name}
                        </h4>
                        <p className="text-[9px] text-[#78594d] truncate mt-0.5 font-medium">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t border-[#faede5] pt-1.5">
                      <span className="text-xs font-black text-[#943013]">
                        {money(item.price)}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          updateQuantity(item.id, 1)
                        }}
                        className="h-6 px-2 rounded-md bg-[#943013] text-white flex items-center gap-0.5 text-[10px] font-bold hover:bg-[#76230c]"
                      >
                        <Plus className="size-2.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ===================== VIEW 2: MENU (2-COLUMN POSTER GRID) ===================== */}
        {view === "menu" && (
          <div className="space-y-3">
            {/* SEARCH */}
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-[#8a6556]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tacos, bowls, drinks..."
                className="w-full rounded-xl border border-[#ebd5c8] bg-white pl-8 pr-7 py-2 text-xs text-[#1f1511] placeholder:text-[#9e7d6f] focus:border-[#943013] focus:outline-none shadow-2xs"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#8a6556] font-bold"
                >
                  Clear
                </button>
              )}
            </div>

            {/* SPICE SELECTOR */}
            <div className="rounded-xl bg-white border border-[#ebd5c8] p-2 shadow-2xs">
              <div className="flex items-center justify-between mb-1 px-0.5">
                <span className="text-[9px] font-black uppercase tracking-wider text-[#943013]">
                  🌶️ Spice Level
                </span>
                <span className="text-[9px] text-[#78594d]">Filter items</span>
              </div>
              <div className="grid grid-cols-4 gap-1 text-center">
                {HEAT_LEVELS.map((hl) => (
                  <button
                    key={hl.id}
                    onClick={() => setActiveHeat(hl.id)}
                    className={cn(
                      "rounded-lg py-1 text-[10px] font-black transition-all flex items-center justify-center gap-1",
                      activeHeat === hl.id
                        ? "bg-[#943013] text-white shadow-2xs"
                        : "bg-[#faf6f0] text-[#78594d] hover:bg-[#faede5]"
                    )}
                  >
                    <span>{hl.icon}</span>
                    <span className="truncate">{hl.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* CATEGORY SELECTOR TILES */}
            <div className="flex gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={cn(
                    "shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-black transition-all flex items-center gap-1",
                    activeCategory === cat.id
                      ? "bg-[#943013] text-white shadow-2xs"
                      : "bg-white border border-[#ebd5c8] text-[#78594d] hover:bg-[#faede5]"
                  )}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>

            {/* 2-COLUMN POSTER CARDS GRID */}
            <div className="grid grid-cols-2 gap-2">
              {filteredItems.map((item) => {
                const count = quantities[item.id] || 0
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedDish(item)}
                    className="poster-card cursor-pointer rounded-xl border border-[#ebd5c8] bg-white p-2 shadow-2xs hover:border-[#b83d18] transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-4/3 w-full rounded-lg overflow-hidden bg-[#faece4]">
                        <Image src={item.image} alt={item.name} fill className="object-cover" />
                        <span className="absolute top-1 left-1 rounded bg-[#943013] px-1.5 py-0.2 text-[8px] font-black text-white">
                          {item.heat === "Spicy"
                            ? "🔥 Spicy"
                            : item.heat === "Medium"
                            ? "🌶️ Med"
                            : "🌿 Mild"}
                        </span>
                        {item.badge && (
                          <span className="absolute top-1 right-1 rounded bg-[#f59e0b] px-1 py-0.2 text-[8px] font-black text-[#591705]">
                            {item.badge}
                          </span>
                        )}
                        <span className="absolute bottom-1 right-1 rounded bg-black/60 px-1 py-0.2 text-[8px] font-bold text-white">
                          {item.prepTime}
                        </span>
                      </div>

                      <div className="mt-1.5">
                        <h4 className="text-[11px] font-black text-[#1f1511] leading-tight truncate">
                          {item.name}
                        </h4>
                        <p className="text-[9px] text-[#78594d] truncate mt-0.5 font-medium">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t border-[#faede5] pt-1.5">
                      <span className="text-xs font-black text-[#943013]">
                        {money(item.price)}
                      </span>

                      {count === 0 ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            updateQuantity(item.id, 1)
                          }}
                          className="h-6 px-2 rounded-md bg-[#943013] text-[10px] font-black text-white shadow-2xs hover:bg-[#76230c] flex items-center gap-0.5 transition-colors"
                        >
                          <Plus className="size-2.5" />
                          <span>Add</span>
                        </button>
                      ) : (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex h-6 items-center rounded-md border border-[#943013] bg-white"
                        >
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              updateQuantity(item.id, -1)
                            }}
                            className="size-5 flex items-center justify-center text-[#943013] hover:bg-[#faede5]"
                          >
                            <Minus className="size-2.5" />
                          </button>
                          <span className="w-4 text-center text-[10px] font-black text-[#943013]">
                            {count}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              updateQuantity(item.id, 1)
                            }}
                            className="size-5 flex items-center justify-center text-[#943013] hover:bg-[#faede5]"
                          >
                            <Plus className="size-2.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* ===================== VIEW 3: ORDERS (ORDER TICKET) ===================== */}
        {view === "orders" && (
          <div className="space-y-3">
            <div className="rounded-2xl border-2 border-[#ebd5c8] bg-white p-3.5 shadow-sm text-xs space-y-3">
              <div className="flex items-center justify-between border-b-2 border-dashed border-[#ebd5c8] pb-2.5">
                <div>
                  <span className="text-[9px] font-black uppercase text-[#943013] tracking-wider">
                    Kitchen Ticket · Table 09
                  </span>
                  <h3 className="text-xs font-black text-[#1f1511]">Dine-In Order Slip</h3>
                  <p className="text-[9px] text-[#78594d]">Order #CF-9082</p>
                </div>
                <div className="text-right">
                  <span className="rounded bg-[#faede5] text-[#943013] px-1.5 py-0.2 text-[9px] font-black uppercase">
                    Active Tab
                  </span>
                  <p className="text-[9px] text-[#78594d] mt-0.5 font-mono">12:45 PM</p>
                </div>
              </div>

              {cartItems.length === 0 ? (
                <div className="py-6 text-center text-[#78594d]">
                  <ShoppingBag className="size-8 mx-auto text-[#d4b9ab] mb-2" />
                  <p className="font-bold text-xs text-[#1f1511]">Your Table 09 tray is empty</p>
                  <p className="text-[10px] mt-0.5">Explore our menu to build your table order.</p>
                  <button
                    onClick={() => navigate("menu")}
                    className="mt-3 inline-flex items-center gap-1 rounded-lg bg-[#943013] px-3 py-1.5 text-xs font-black text-white hover:bg-[#76230c]"
                  >
                    <span>Open Menu</span>
                    <ArrowRight className="size-3" />
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="divide-y divide-[#faede5]">
                    {cartItems.map((it) => (
                      <div key={it.id} className="py-1.5 flex items-center justify-between">
                        <div className="min-w-0 flex-1 pr-2">
                          <p className="font-black text-[#1f1511] text-[11px] truncate">
                            {quantities[it.id]}× {it.name}
                          </p>
                          <p className="text-[9px] text-[#78594d] truncate">{it.subtitle}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-black text-[#943013] text-[11px]">
                            {money(it.price * quantities[it.id])}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* FREE CONDIMENTS */}
                  <div className="rounded-xl bg-[#faf6f0] border border-[#ebd5c8] p-2.5 space-y-1.5">
                    <span className="text-[9px] font-black uppercase tracking-wider text-[#943013] block">
                      Free Condiments (৳0)
                    </span>
                    <div className="grid grid-cols-3 gap-1 text-[9px]">
                      <button
                        onClick={() => setFreeLime(!freeLime)}
                        className={cn(
                          "rounded-lg p-1 border font-bold text-center transition-all truncate",
                          freeLime
                            ? "bg-[#943013] text-white border-[#943013]"
                            : "bg-white border-[#ebd5c8] text-[#78594d]"
                        )}
                      >
                        🍋 Lime
                      </button>
                      <button
                        onClick={() => setFreeGreenSalsa(!freeGreenSalsa)}
                        className={cn(
                          "rounded-lg p-1 border font-bold text-center transition-all truncate",
                          freeGreenSalsa
                            ? "bg-[#943013] text-white border-[#943013]"
                            : "bg-white border-[#ebd5c8] text-[#78594d]"
                        )}
                      >
                        🌿 Green Salsa
                      </button>
                      <button
                        onClick={() => setFreePickledOnion(!freePickledOnion)}
                        className={cn(
                          "rounded-lg p-1 border font-bold text-center transition-all truncate",
                          freePickledOnion
                            ? "bg-[#943013] text-white border-[#943013]"
                            : "bg-white border-[#ebd5c8] text-[#78594d]"
                        )}
                      >
                        🧅 Onion
                      </button>
                    </div>
                  </div>

                  {/* Totals */}
                  <div className="space-y-1 border-t border-dashed border-[#ebd5c8] pt-2 text-[#78594d] text-[11px]">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>{money(cartSubtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Service (5%)</span>
                      <span>{money(serviceCharge)}</span>
                    </div>
                    <div className="flex justify-between font-black text-xs text-[#1f1511] border-t border-[#faede5] pt-1">
                      <span>Total Due</span>
                      <span className="text-[#943013]">{money(cartTotal)}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setCartDrawerOpen(true)}
                    className="w-full rounded-xl bg-[#943013] py-2 text-xs font-black text-white shadow-xs hover:bg-[#76230c] transition-colors flex items-center justify-center gap-1"
                  >
                    <span>Send Order to Kitchen</span>
                    <ArrowRight className="size-3" />
                  </button>
                </div>
              )}
            </div>

            {/* Assistance */}
            <div className="rounded-xl border border-[#ebd5c8] bg-white p-2.5 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-black text-[#1f1511]">Need table assistance?</h4>
                <p className="text-[9px] text-[#78594d]">Napkins, extra sauces, or bill.</p>
              </div>
              <button
                onClick={callWaiter}
                className="rounded-lg border border-[#943013] px-2.5 py-1 text-[11px] font-black text-[#943013] hover:bg-[#faede5]"
              >
                Call Waiter
              </button>
            </div>
          </div>
        )}

        {/* ===================== VIEW 4: OFFERS ===================== */}
        {view === "offers" && (
          <div className="space-y-2.5">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-[#943013]">
                Special Offers & Combos
              </h3>
              <p className="text-[9px] text-[#78594d]">Table 09 exclusive diner perks</p>
            </div>

            {[
              {
                title: "Taco Trio + Free Iced Tea",
                code: "FIESTA3",
                desc: "Order 3 tacos and get a free chilled Iced Hibiscus Tea.",
                discount: "Free ৳240 Drink",
                tag: "Popular",
              },
              {
                title: "Family Feast Combo",
                code: "CANTINA6",
                desc: "6 tacos + Large Guacamole + 2 Iced Drinks for ৳1,750.",
                discount: "Save ৳350",
                tag: "Best Value",
              },
              {
                title: "Churros Sweet Finish",
                code: "DULCE100",
                desc: "৳100 off hot cinnamon churros with caramel dip on orders over ৳1,200.",
                discount: "৳100 Off",
                tag: "Dessert",
              },
            ].map((deal, i) => (
              <div
                key={i}
                className="rounded-xl border border-[#ebd5c8] bg-white p-3 shadow-2xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded bg-[#faede5] px-1.5 py-0.2 text-[8px] font-black text-[#943013]">
                    {deal.tag}
                  </span>
                  <span className="font-mono text-[10px] font-black text-[#943013] bg-[#faf6f0] px-1.5 py-0.2 rounded border border-[#ebd5c8]">
                    {deal.code}
                  </span>
                </div>
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="text-xs font-black text-[#1f1511]">{deal.title}</h4>
                    <p className="text-[10px] text-[#78594d] mt-0.5 leading-snug">{deal.desc}</p>
                  </div>
                  <span className="shrink-0 text-[11px] font-black text-[#15803d] ml-1.5">
                    {deal.discount}
                  </span>
                </div>
                <button
                  onClick={() => navigate("menu")}
                  className="text-[11px] font-black text-[#943013] hover:underline"
                >
                  Claim Offer →
                </button>
              </div>
            ))}
          </div>
        )}

        {/* ===================== VIEW 5: REVIEWS ===================== */}
        {view === "reviews" && (
          <div className="space-y-2.5">
            <div className="rounded-2xl border border-[#ebd5c8] bg-white p-3.5 text-center shadow-2xs">
              <div className="text-2xl font-black text-[#943013]">4.9</div>
              <div className="mt-0.5 flex justify-center text-[#f59e0b]">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="size-3 fill-current" />
                ))}
              </div>
              <p className="text-[10px] text-[#78594d] mt-0.5">From 2,840 verified table diners</p>

              <div className="mt-2.5 grid grid-cols-3 gap-1 border-t border-[#faede5] pt-2 text-[9px]">
                <div>
                  <span className="font-black text-[#943013] text-xs">99%</span>
                  <p className="text-[#78594d]">Rich Broth</p>
                </div>
                <div>
                  <span className="font-black text-[#943013] text-xs">98%</span>
                  <p className="text-[#78594d]">Tortillas</p>
                </div>
                <div>
                  <span className="font-black text-[#943013] text-xs">95%</span>
                  <p className="text-[#78594d]">Speed</p>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              {[
                {
                  name: "Sofia R.",
                  tag: "Verified · Table 09",
                  comment:
                    "The dipping broth has incredible flavor depth. Dipping the crispy beef taco is heavenly.",
                  time: "Today",
                },
                {
                  name: "Tareq Ahmed",
                  tag: "Verified Diner",
                  comment:
                    "Roasted pork with sweet pineapple chunks is so tasty. Best tacos in town.",
                  time: "Yesterday",
                },
              ].map((r, i) => (
                <div key={i} className="rounded-xl border border-[#ebd5c8] bg-white p-2.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-black text-[#1f1511]">{r.name}</span>
                      <span className="ml-1 text-[8px] text-[#943013] font-bold bg-[#faede5] px-1 py-0.2 rounded">
                        {r.tag}
                      </span>
                    </div>
                    <span className="text-[9px] text-[#a88a7c]">{r.time}</span>
                  </div>
                  <p className="mt-1 text-[10px] text-[#593d33] leading-relaxed">{r.comment}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* 3. MOBILE FLOATING DOCK (3-Button Island, Perfectly Fitted) */}
      <nav className="fixed bottom-3 inset-x-3 z-40 max-w-[360px] mx-auto">
        <div className="flex items-center justify-between rounded-2xl bg-[#943013] p-1 text-white shadow-xl border border-[#b83d18]">
          <button
            onClick={() => navigate("menu")}
            className={cn(
              "flex-1 py-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition-all uppercase tracking-wider",
              view === "menu"
                ? "bg-white text-[#943013] shadow-xs"
                : "text-white/85 hover:text-white"
            )}
          >
            <span>🌮</span>
            <span>Menu</span>
          </button>

          <button
            onClick={() => (cartCount > 0 ? setCartDrawerOpen(true) : navigate("orders"))}
            className={cn(
              "flex-1 py-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition-all uppercase tracking-wider",
              view === "orders" || cartDrawerOpen
                ? "bg-[#f59e0b] text-[#591705] shadow-xs"
                : "text-white/85 hover:text-white"
            )}
          >
            <ShoppingBag className="size-3" />
            <span>Tray {cartCount > 0 ? `(${cartCount})` : ""}</span>
          </button>

          <button
            onClick={() => navigate("offers")}
            className={cn(
              "flex-1 py-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition-all uppercase tracking-wider",
              view === "offers"
                ? "bg-white text-[#943013] shadow-xs"
                : "text-white/85 hover:text-white"
            )}
          >
            <span>🔥</span>
            <span>Deals</span>
          </button>
        </div>
      </nav>

      {/* 4. DISH INSPECTION MODAL */}
      {selectedDish && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-2xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-3.5 shadow-2xl border border-[#ebd5c8]">
            <div className="relative aspect-16/10 w-full rounded-xl overflow-hidden bg-[#faece4]">
              <Image src={selectedDish.image} alt={selectedDish.name} fill className="object-cover" />
              <button
                onClick={() => setSelectedDish(null)}
                className="absolute top-2 right-2 size-7 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
              >
                <X className="size-3.5" />
              </button>
              <span className="absolute bottom-2 left-2 rounded bg-[#943013] px-1.5 py-0.2 text-[8px] font-black text-white">
                {selectedDish.heat}
              </span>
            </div>

            <div className="mt-2.5">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-xs font-black text-[#1f1511]">{selectedDish.name}</h3>
                  <p className="text-[10px] text-[#78594d] font-bold">{selectedDish.subtitle}</p>
                </div>
                <span className="text-xs font-black text-[#943013]">{money(selectedDish.price)}</span>
              </div>

              <p className="text-[11px] text-[#593d33] mt-1.5 leading-snug">{selectedDish.shortDesc}</p>

              <div className="mt-2 flex flex-wrap gap-1">
                {selectedDish.ingredients.map((ing, i) => (
                  <span
                    key={i}
                    className="rounded bg-[#faede5] px-1.5 py-0.5 text-[8px] font-bold text-[#943013]"
                  >
                    {ing}
                  </span>
                ))}
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => {
                    updateQuantity(selectedDish.id, 1)
                    setSelectedDish(null)
                  }}
                  className="flex-1 rounded-xl bg-[#943013] py-2 text-xs font-black text-white hover:bg-[#76230c]"
                >
                  Add to Table Tray ({money(selectedDish.price)})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. TABLE WI-FI MODAL */}
      {wifiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-2xs">
          <div className="w-full max-w-xs rounded-2xl bg-white p-4 shadow-2xl border border-[#ebd5c8] text-center">
            <div className="flex justify-end">
              <button onClick={() => setWifiModalOpen(false)} className="text-[#78594d]">
                <X className="size-4" />
              </button>
            </div>
            <div className="size-9 mx-auto rounded-full bg-[#faede5] flex items-center justify-center text-[#943013]">
              <Wifi className="size-4" />
            </div>
            <h3 className="mt-1.5 text-xs font-black text-[#943013]">Table 09 Wi-Fi</h3>
            <p className="text-[10px] text-[#78594d] mt-0.5">High-speed guest Wi-Fi</p>

            <div className="mt-2.5 p-2.5 rounded-xl bg-[#faf6f0] border border-[#ebd5c8] text-xs text-left space-y-1.5">
              <div>
                <span className="text-[9px] text-[#78594d]">Network SSID</span>
                <p className="font-black text-[11px] text-[#1f1511]">CasaFuego_Guest_5G</p>
              </div>
              <div className="flex justify-between items-center">
                <div>
                  <span className="text-[9px] text-[#78594d]">Password</span>
                  <p className="font-mono font-bold text-[11px] text-[#1f1511]">tacosandfuego</p>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText("tacosandfuego")
                    alert("Wi-Fi password copied!")
                  }}
                  className="rounded bg-[#943013] px-2 py-0.5 text-[9px] font-bold text-white flex items-center gap-0.5"
                >
                  <Copy className="size-2.5" />
                  <span>Copy</span>
                </button>
              </div>
            </div>

            <button
              onClick={() => setWifiModalOpen(false)}
              className="mt-2.5 w-full rounded-xl bg-[#943013] py-1.5 text-xs font-black text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* 6. TABLE 09 TRAY CHECKOUT DRAWER */}
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-2xs">
          <div className="w-full max-w-lg mx-auto rounded-t-2xl bg-white p-3.5 shadow-2xl border-t border-[#ebd5c8] max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#faede5] pb-2">
              <div className="flex items-center gap-1.5">
                <Receipt className="size-4 text-[#943013]" />
                <h3 className="text-xs font-black text-[#943013]">Table 09 Order Tray</h3>
              </div>
              <button onClick={() => setCartDrawerOpen(false)} className="p-1 text-[#78594d]">
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-2.5 space-y-1.5">
              {cartItems.map((item) => (
                <div key={item.id} className="flex items-center justify-between text-xs py-1">
                  <div className="min-w-0 flex-1 pr-2">
                    <p className="font-black text-[#1f1511] text-[11px] truncate">{item.name}</p>
                    <p className="text-[9px] text-[#78594d]">{money(item.price)} each</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex h-6 items-center rounded border border-[#ebd5c8]">
                      <button
                        onClick={() => updateQuantity(item.id, -1)}
                        className="size-5 flex items-center justify-center text-[#943013]"
                      >
                        <Minus className="size-2.5" />
                      </button>
                      <span className="w-4 text-center text-[10px] font-black text-[#943013]">
                        {quantities[item.id]}
                      </span>
                      <button
                        onClick={() => updateQuantity(item.id, 1)}
                        className="size-5 flex items-center justify-center text-[#943013]"
                      >
                        <Plus className="size-2.5" />
                      </button>
                    </div>
                    <span className="w-14 text-right font-black text-[#943013] text-[11px]">
                      {money(item.price * quantities[item.id])}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#faede5] pt-2.5 space-y-1 text-xs">
              <div className="flex justify-between text-[#78594d] text-[11px]">
                <span>Items Subtotal</span>
                <span>{money(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-[#78594d] text-[11px]">
                <span>Service Fee (5%)</span>
                <span>{money(serviceCharge)}</span>
              </div>
              <div className="flex justify-between font-black text-xs text-[#1f1511] pt-1 border-t border-[#faede5]">
                <span>Total Amount Due</span>
                <span className="text-[#943013]">{money(cartTotal)}</span>
              </div>

              <button
                onClick={() => {
                  setQuantities({})
                  setCartDrawerOpen(false)
                  navigate("orders")
                }}
                className="mt-2.5 w-full rounded-xl bg-[#943013] py-2 text-xs font-black text-white shadow-md hover:bg-[#76230c] transition-colors uppercase tracking-wider"
              >
                Send Order to Kitchen ({money(cartTotal)})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
