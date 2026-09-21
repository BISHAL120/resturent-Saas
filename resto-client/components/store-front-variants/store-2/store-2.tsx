"use client"

import Image from "next/image"
import { useRouter } from "next/navigation"
import { useGSAP } from "@gsap/react"
import { gsap } from "gsap"
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  Flame,
  Heart,
  Home,
  Info,
  Layers,
  MapPin,
  Menu as MenuIcon,
  Minus,
  Percent,
  Plus,
  Receipt,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  UtensilsCrossed,
  Wifi,
  X,
} from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { useEffect, useMemo, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

gsap.registerPlugin(useGSAP)

export type Store2View = "home" | "menu" | "orders" | "reviews" | "offers"

interface MenuItem {
  id: number
  name: string
  subLabel: string
  category: string
  price: number
  rating: number
  prepTime: string
  image: string
  description: string
  tag?: string
  brothDepth?: number // 1-5
  calories?: string
  allergens?: string[]
}

const CATEGORIES = [
  { id: "All", label: "All Items", icon: "✨" },
  { id: "Ramen", label: "Craft Ramen", icon: "🍜" },
  { id: "Donburi", label: "Rice Bowls", icon: "🍚" },
  { id: "Yakitori", label: "Skewer Grill", icon: "🍢" },
  { id: "Sashimi", label: "Raw & Fresh", icon: "🐟" },
  { id: "Drinks", label: "Matcha & Bar", icon: "🍵" },
]

const MENU_ITEMS: MenuItem[] = [
  {
    id: 201,
    name: "Black Garlic Tonkotsu Ramen",
    subLabel: "Rich 20h Pork Bone Broth",
    category: "Ramen",
    price: 840,
    rating: 4.9,
    prepTime: "12 min",
    image: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=900&q=85",
    description:
      "20-hour simmered pork bone broth, charred black garlic mayu, tender rolled chashu, nitamago egg, menma bamboo & nori.",
    tag: "Master Broth",
    brothDepth: 5,
    calories: "690 kcal",
    allergens: ["Egg", "Soy", "Gluten"],
  },
  {
    id: 202,
    name: "Spicy Red Miso Ramen",
    subLabel: "Aged Miso & Minced Pork",
    category: "Ramen",
    price: 790,
    rating: 4.8,
    prepTime: "14 min",
    image: "https://images.unsplash.com/photo-1557872943-16a5ac26437e?auto=format&fit=crop&w=900&q=85",
    description:
      "Aged red miso, wok-charred minced pork, buttered sweet corn, scallions and house chili sesame oil.",
    tag: "Spicy Pick",
    brothDepth: 4,
    calories: "720 kcal",
    allergens: ["Sesame", "Soy", "Gluten"],
  },
  {
    id: 203,
    name: "A5 Wagyu Truffle Rice Bowl",
    subLabel: "Seared Beef & Onsen Egg",
    category: "Donburi",
    price: 1280,
    rating: 5.0,
    prepTime: "15 min",
    image: "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=85",
    description:
      "Thinly sliced flash-seared A5 Wagyu, 63°C onsen tamago, shaved black summer truffle, scallions and tare over Niigata rice.",
    tag: "Signature",
    calories: "640 kcal",
    allergens: ["Egg", "Soy"],
  },
  {
    id: 204,
    name: "Grilled Eel Claypot Rice",
    subLabel: "Charcoal Grilled Freshwater Eel",
    category: "Donburi",
    price: 980,
    rating: 4.9,
    prepTime: "12 min",
    image: "https://images.unsplash.com/photo-1617093727343-374698b1b08d?auto=format&fit=crop&w=900&q=85",
    description:
      "Binchotan charcoal-grilled freshwater eel, sansho mountain pepper, sweet dashi glaze and shredded egg crepe.",
    calories: "580 kcal",
    allergens: ["Fish", "Soy"],
  },
  {
    id: 205,
    name: "Charcoal Skewer Moriawase (5 pcs)",
    subLabel: "Grilled Chicken & Scallion",
    category: "Yakitori",
    price: 680,
    rating: 4.8,
    prepTime: "16 min",
    image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=85",
    description:
      "Tare glazed chicken thigh & scallion (Negima), tsukune meatball with yolk dip, and grilled shiitake caps.",
    tag: "Charcoal Fired",
    calories: "450 kcal",
    allergens: ["Egg", "Soy"],
  },
  {
    id: 206,
    name: "Bluefin & Salmon Sashimi",
    subLabel: "Fresh Norwegian Atlantic Salmon",
    category: "Sashimi",
    price: 920,
    rating: 4.9,
    prepTime: "8 min",
    image: "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=900&q=85",
    description:
      "Thick slices of fresh Norwegian Atlantic salmon and Pacific bluefin akami, fresh grated Shizuoka wasabi and shiso.",
    tag: "Wild Caught",
    calories: "320 kcal",
    allergens: ["Fish"],
  },
  {
    id: 207,
    name: "Ceremonial Kyoto Matcha Latte",
    subLabel: "First Harvest Kyoto Green Tea",
    category: "Drinks",
    price: 360,
    rating: 4.9,
    prepTime: "5 min",
    image: "https://images.unsplash.com/photo-1536256263959-770b48d82b0a?auto=format&fit=crop&w=900&q=85",
    description:
      "Whisked single-origin Uji ceremonial matcha poured over steamed organic oat milk with hint of raw cane.",
    calories: "140 kcal",
  },
  {
    id: 208,
    name: "Sparkling Yuzu Citrus Soda",
    subLabel: "Cold Pressed Kochi Yuzu",
    category: "Drinks",
    price: 280,
    rating: 4.7,
    prepTime: "3 min",
    image: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=900&q=85",
    description:
      "Cold-pressed Kochi yuzu juice, sparkling mineral water, crushed ice and fragrant fresh mint leaf.",
    calories: "90 kcal",
  },
]

const money = (v: number) => `৳${v.toLocaleString("en-BD")}`

export default function StoreTwo({ view = "home" }: { view?: Store2View }) {
  const router = useRouter()
  const [activeCategory, setActiveCategory] = useState("All")
  const [searchQuery, setSearchQuery] = useState("")
  const [quantities, setQuantities] = useState<Record<number, number>>({})
  const [favorites, setFavorites] = useState<number[]>([201])
  const [cartOpen, setCartOpen] = useState(false)
  const [wifiOpen, setWifiOpen] = useState(false)
  const [activeItemDetail, setActiveItemDetail] = useState<MenuItem | null>(null)
  const [serviceNotified, setServiceNotified] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("nori-cart")
      const savedFavs = window.localStorage.getItem("nori-favs")
      if (saved) setQuantities(JSON.parse(saved))
      if (savedFavs) setFavorites(JSON.parse(savedFavs))
    } catch {}
  }, [])

  useEffect(() => {
    window.localStorage.setItem("nori-cart", JSON.stringify(quantities))
    window.localStorage.setItem("nori-favs", JSON.stringify(favorites))
  }, [favorites, quantities])

  const navigate = (v: Store2View) => {
    const map: Record<Store2View, string> = {
      home: "/store2",
      menu: "/store2/menu",
      orders: "/store2/orders",
      offers: "/store2/offers",
      reviews: "/store2/reviews",
    }
    router.push(map[v])
  }

  const updateQuantity = (id: number, delta: number) => {
    setQuantities((prev) => ({
      ...prev,
      [id]: Math.max(0, (prev[id] || 0) + delta),
    }))
  }

  const toggleFavorite = (id: number) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  const cartItems = useMemo(() => {
    return MENU_ITEMS.filter((it) => (quantities[it.id] || 0) > 0)
  }, [quantities])

  const cartCount = cartItems.reduce((acc, it) => acc + quantities[it.id], 0)
  const cartSubtotal = cartItems.reduce((acc, it) => acc + it.price * quantities[it.id], 0)

  const filteredItems = useMemo(() => {
    return MENU_ITEMS.filter((item) => {
      const matchesCat = activeCategory === "All" || item.category === activeCategory
      const matchesSearch =
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.subLabel.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase())
      return matchesCat && matchesSearch
    })
  }, [activeCategory, searchQuery])

  // GSAP Animations
  useGSAP(
    () => {
      gsap.from(".nori-card", {
        y: 20,
        opacity: 0,
        stagger: 0.05,
        duration: 0.45,
        ease: "power2.out",
        clearProps: "all",
      })
    },
    { scope: containerRef, dependencies: [view, activeCategory, searchQuery] }
  )

  const callService = () => {
    setServiceNotified(true)
    setTimeout(() => setServiceNotified(false), 3000)
  }

  return (
    <div
      ref={containerRef}
      className="min-h-screen bg-[#f5f3ec] text-[#1a1d20] font-sans antialiased pb-32 selection:bg-[#1b4332] selection:text-white"
    >
      {/* 1. CRAFT JAPANESE HEADER WITH HANKO STAMP */}
      <header className="sticky top-0 z-40 border-b border-[#e6e2d6] bg-[#f5f3ec]/95 backdrop-blur-md">
        {/* Top Mini Status Bar */}
        <div className="bg-[#121619] px-4 py-1 text-white text-[10px] flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="flex size-1.5 rounded-full bg-[#10b981] animate-pulse" />
            <span className="text-[#a4abb3]">Kitchen Active · Broth Simmering 20h</span>
          </div>
          <span className="font-mono text-[#e5a93c] font-semibold">TABLE 04</span>
        </div>

        {/* Brand Bar */}
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-2.5">
          <button onClick={() => navigate("home")} className="flex items-center gap-2.5 text-left">
            {/* Monogram Stamp */}
            <div className="flex size-9 items-center justify-center rounded-lg bg-[#c82828] text-white shadow-xs font-serif font-black text-sm tracking-widest border border-[#a41a1a]">
              NS
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-black tracking-tight text-[#121619] font-serif">
                  Nori & Stone
                </h1>
              </div>
              <p className="text-[10px] text-[#55606b] font-medium">Tokyo Izakaya & Craft Ramen</p>
            </div>
          </button>

          {/* Quick Utility Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setWifiOpen(true)}
              className="flex h-8 items-center gap-1.5 rounded-full border border-[#d8d2c4] bg-white px-3 text-xs font-semibold text-[#121619] shadow-2xs hover:bg-[#eae5d8] transition-colors"
            >
              <Wifi className="size-3.5 text-[#1b4332]" />
              <span>Wi-Fi</span>
            </button>

            <button
              onClick={callService}
              className={cn(
                "flex size-8 items-center justify-center rounded-full border transition-all",
                serviceNotified
                  ? "bg-[#10b981] text-white border-[#10b981]"
                  : "border-[#d8d2c4] bg-white text-[#121619] shadow-2xs hover:bg-[#eae5d8]"
              )}
              title="Call Waiter"
            >
              <Bell className="size-3.5" />
            </button>
          </div>
        </div>

        {/* View Switcher Tabs */}
        <div className="mx-auto flex max-w-lg justify-between border-t border-[#e6e2d6] px-4 py-1.5 text-xs font-medium">
          {[
            { id: "home", label: "Overview", icon: Home },
            { id: "menu", label: "Ramen & Dishes", icon: UtensilsCrossed },
            { id: "orders", label: `Order Tab (${cartCount})`, icon: ShoppingBag },
            { id: "offers", label: "Deals", icon: Tag },
            { id: "reviews", label: "Reviews (4.9★)", icon: Star },
          ].map((tab) => {
            const active = view === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => navigate(tab.id as Store2View)}
                className={cn(
                  "relative py-1 text-[11px] font-semibold transition-colors flex items-center gap-1",
                  active ? "text-[#1b4332]" : "text-[#67727c] hover:text-[#121619]"
                )}
              >
                <span>{tab.label}</span>
                {active && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#1b4332]" />
                )}
              </button>
            )
          })}
        </div>
      </header>

      {/* Staff Call Banner Notice */}
      {serviceNotified && (
        <div className="bg-[#1b4332] text-white text-xs py-2 px-4 text-center font-medium animate-in fade-in slide-in-from-top-2">
          Staff notified for Table 04. Someone will arrive at your table shortly.
        </div>
      )}

      {/* 2. MAIN CONTENT BY VIEW */}
      <main className="mx-auto max-w-lg px-4 pt-4">
        {/* VIEW 1: HOME */}
        {view === "home" && (
          <div className="space-y-4">
            {/* Cinematic Hero */}
            <div className="relative overflow-hidden rounded-2xl bg-[#121619] text-white p-5 shadow-sm border border-[#2a3036]">
              <div className="relative z-10">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#1b4332] border border-[#2d6a4f] px-2.5 py-0.5 text-[10px] font-bold text-[#b7e4c7]">
                  <Sparkles className="size-3" />
                  <span>Kuro Mayu Master Tonkotsu Live</span>
                </div>
                <h2 className="mt-2 text-2xl font-black font-serif tracking-tight">
                  Nori & Stone
                </h2>
                <p className="mt-1 text-xs text-[#a4abb3] leading-relaxed max-w-[270px]">
                  Slow-brewed rich collagen broth, binchotan charcoal skewers, and cold ceremonial matcha.
                </p>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    onClick={() => navigate("menu")}
                    className="flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#121619] shadow-sm hover:bg-[#ebe6db] transition-colors"
                  >
                    <span>Browse Table Menu</span>
                    <ArrowRight className="size-3.5" />
                  </button>

                  <button
                    onClick={() => setWifiOpen(true)}
                    className="flex items-center gap-1 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    <Wifi className="size-3" />
                    <span>Wi-Fi Access</span>
                  </button>
                </div>
              </div>

              <div className="absolute right-0 bottom-0 top-0 w-44 opacity-35">
                <Image
                  src="https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=600&q=80"
                  alt="Ramen bowl"
                  fill
                  className="object-cover"
                />
              </div>
            </div>

            {/* Quick Feature Pillars */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="bg-white rounded-xl border border-[#e4dfd5] p-3 shadow-2xs">
                <div className="size-8 mx-auto rounded-lg bg-[#f0ebe0] flex items-center justify-center text-[#1b4332] font-black text-sm">
                  20h
                </div>
                <h3 className="font-bold text-[#121619] mt-1.5 text-[11px]">Simmered Broth</h3>
                <p className="text-[10px] text-[#717b84]">Pork bone & kombu</p>
              </div>

              <div className="bg-white rounded-xl border border-[#e4dfd5] p-3 shadow-2xs">
                <div className="size-8 mx-auto rounded-lg bg-[#f0ebe0] flex items-center justify-center text-[#c82828] font-black text-sm">
                  🍢
                </div>
                <h3 className="font-bold text-[#121619] mt-1.5 text-[11px]">Binchotan Grill</h3>
                <p className="text-[10px] text-[#717b84]">Smoky yakitori tare</p>
              </div>

              <div className="bg-white rounded-xl border border-[#e4dfd5] p-3 shadow-2xs">
                <div className="size-8 mx-auto rounded-lg bg-[#f0ebe0] flex items-center justify-center text-[#d4af37] font-black text-sm">
                  🍵
                </div>
                <h3 className="font-bold text-[#121619] mt-1.5 text-[11px]">Kyoto Matcha</h3>
                <p className="text-[10px] text-[#717b84]">Stone ground fresh</p>
              </div>
            </div>

            {/* Chef Highlights Showcase */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold tracking-wider uppercase text-[#121619]">
                  Today&apos;s Signature Dishes
                </h3>
                <button
                  onClick={() => navigate("menu")}
                  className="text-xs font-semibold text-[#1b4332] hover:underline flex items-center gap-1"
                >
                  <span>View All 8 Items</span>
                  <ArrowRight className="size-3" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {MENU_ITEMS.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setActiveItemDetail(item)}
                    className="group cursor-pointer rounded-xl border border-[#e4dfd5] bg-white p-2.5 shadow-2xs hover:border-[#b8b2a5] transition-all"
                  >
                    <div className="relative aspect-4/3 w-full rounded-lg overflow-hidden bg-[#e8e4db]">
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {item.tag && (
                        <span className="absolute top-1.5 left-1.5 rounded bg-[#121619]/90 backdrop-blur-xs px-1.5 py-0.5 text-[8px] font-bold text-white">
                          {item.tag}
                        </span>
                      )}
                    </div>
                    <div className="mt-2">
                      <h4 className="text-xs font-bold text-[#121619] truncate">{item.name}</h4>
                      <p className="text-[10px] text-[#717b84] font-medium truncate">{item.subLabel}</p>
                      <div className="mt-1.5 flex items-center justify-between">
                        <span className="text-xs font-bold text-[#1b4332]">{money(item.price)}</span>
                        <div className="flex items-center gap-0.5 text-[10px] text-[#d4af37] font-bold">
                          <Star className="size-2.5 fill-current" />
                          <span>{item.rating}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: MENU */}
        {view === "menu" && (
          <div className="space-y-3">
            {/* Search and Filters */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#8a929a]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ramen, yakitori, donburi..."
                className="w-full rounded-xl border border-[#dedad0] bg-white pl-9 pr-3 py-2 text-xs text-[#121619] placeholder:text-[#99a0a8] focus:border-[#1b4332] focus:outline-none shadow-2xs"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#8a929a]"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Category Pills */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={cn(
                    "shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition-all flex items-center gap-1.5",
                    activeCategory === cat.id
                      ? "bg-[#121619] text-white shadow-2xs"
                      : "bg-white border border-[#dedad0] text-[#5c656e] hover:bg-[#ede9de]"
                  )}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>

            {/* Item List */}
            <div className="space-y-2.5">
              {filteredItems.length === 0 ? (
                <div className="rounded-xl border border-[#dedad0] bg-white p-8 text-center text-xs text-[#717b84]">
                  No items match your search.
                </div>
              ) : (
                filteredItems.map((item) => {
                  const count = quantities[item.id] || 0
                  const isFav = favorites.includes(item.id)
                  return (
                    <div
                      key={item.id}
                      className="nori-card rounded-xl border border-[#e4dfd5] bg-white p-3 shadow-2xs flex gap-3 transition-all hover:border-[#c9c4b8]"
                    >
                      {/* Dish Image */}
                      <div
                        onClick={() => setActiveItemDetail(item)}
                        className="relative size-22 rounded-lg overflow-hidden bg-[#e8e4db] shrink-0 cursor-pointer"
                      >
                        <Image src={item.image} alt={item.name} fill className="object-cover" />
                        {item.tag && (
                          <span className="absolute top-1 left-1 rounded bg-[#121619]/90 px-1.5 py-0.2 text-[8px] font-bold text-white">
                            {item.tag}
                          </span>
                        )}
                      </div>

                      {/* Content */}
                      <div className="min-w-0 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-1">
                            <div>
                              <h4
                                onClick={() => setActiveItemDetail(item)}
                                className="text-xs font-bold text-[#121619] leading-tight truncate cursor-pointer hover:text-[#1b4332]"
                              >
                                {item.name}
                              </h4>
                              <p className="text-[10px] text-[#717b84] font-medium">{item.subLabel}</p>
                            </div>

                            <button
                              onClick={() => toggleFavorite(item.id)}
                              className="p-1 text-[#8a929a] hover:text-[#c82828]"
                            >
                              <Heart
                                className={cn(
                                  "size-3.5",
                                  isFav ? "fill-[#c82828] text-[#c82828]" : "text-[#a4abb3]"
                                )}
                              />
                            </button>
                          </div>

                          <p className="text-[10px] text-[#55606b] line-clamp-2 mt-0.5 leading-snug">
                            {item.description}
                          </p>
                        </div>

                        <div className="mt-2 flex items-center justify-between border-t border-[#f2eee6] pt-1.5">
                          <div>
                            <span className="text-xs font-bold text-[#121619]">
                              {money(item.price)}
                            </span>
                            <span className="ml-1.5 text-[9px] text-[#8c949c]">
                              ⏱ {item.prepTime}
                            </span>
                          </div>

                          {count === 0 ? (
                            <button
                              onClick={() => updateQuantity(item.id, 1)}
                              className="h-7 rounded-lg bg-[#121619] px-3 text-[11px] font-bold text-white shadow-2xs hover:bg-[#2b3137] flex items-center gap-1 transition-colors"
                            >
                              <Plus className="size-3" />
                              <span>Add</span>
                            </button>
                          ) : (
                            <div className="flex h-7 items-center rounded-lg border border-[#121619] bg-white">
                              <button
                                onClick={() => updateQuantity(item.id, -1)}
                                className="size-6 flex items-center justify-center text-[#121619] hover:bg-[#f2eee6]"
                              >
                                <Minus className="size-3" />
                              </button>
                              <span className="w-6 text-center text-xs font-bold">{count}</span>
                              <button
                                onClick={() => updateQuantity(item.id, 1)}
                                className="size-6 flex items-center justify-center text-[#121619] hover:bg-[#f2eee6]"
                              >
                                <Plus className="size-3" />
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
          </div>
        )}

        {/* VIEW 3: ORDERS (TABLE TAB) */}
        {view === "orders" && (
          <div className="space-y-4">
            {/* Japanese Denpyo Slip Header */}
            <div className="rounded-xl border border-[#dedad0] bg-white p-4 shadow-2xs text-xs space-y-3">
              <div className="flex justify-between items-center border-b border-[#f0ebe1] pb-2">
                <div>
                  <h3 className="font-bold text-sm text-[#121619] font-serif">
                    Table 04 · Active Order Tab
                  </h3>
                  <p className="text-[10px] text-[#717b84]">Izakaya Dining Session</p>
                </div>
                <span className="rounded bg-[#1b4332] text-white px-2 py-0.5 text-[10px] font-bold">
                  Open Tab
                </span>
              </div>

              {cartItems.length === 0 ? (
                <div className="py-8 text-center text-[#717b84]">
                  <ShoppingBag className="size-8 mx-auto text-[#b0b8c0] mb-2" />
                  <p className="font-medium text-xs text-[#121619]">No dishes ordered yet</p>
                  <p className="text-[11px] mt-0.5">Explore our ramen and small plates to begin.</p>
                  <button
                    onClick={() => navigate("menu")}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#121619] px-4 py-2 text-xs font-bold text-white hover:bg-[#2b3137]"
                  >
                    <span>Browse Menu</span>
                    <ArrowRight className="size-3.5" />
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {cartItems.map((it) => (
                    <div
                      key={it.id}
                      className="flex items-center justify-between border-b border-[#f5f1e8] pb-2"
                    >
                      <div>
                        <p className="font-bold text-[#121619]">
                          {quantities[it.id]}× {it.name}
                        </p>
                        <p className="text-[10px] text-[#717b84] font-medium">{it.subLabel}</p>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-[#121619]">
                          {money(it.price * quantities[it.id])}
                        </span>
                        <p className="text-[10px] text-[#717b84]">{money(it.price)} each</p>
                      </div>
                    </div>
                  ))}

                  <div className="space-y-1 pt-1 text-[#55606b]">
                    <div className="flex justify-between">
                      <span>Food Subtotal</span>
                      <span>{money(cartSubtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Service Charge (5%)</span>
                      <span>{money(Math.round(cartSubtotal * 0.05))}</span>
                    </div>
                    <div className="flex justify-between font-bold text-sm text-[#121619] border-t border-[#f0ebe1] pt-1.5">
                      <span>Estimated Tab Total</span>
                      <span>{money(cartSubtotal + Math.round(cartSubtotal * 0.05))}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setCartOpen(true)}
                    className="w-full rounded-xl bg-[#1b4332] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#285d46] transition-colors"
                  >
                    Review Order & Send to Kitchen
                  </button>
                </div>
              )}
            </div>

            {/* Assistance Card */}
            <div className="rounded-xl border border-[#dedad0] bg-white p-3.5 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-[#121619]">Need anything at Table 04?</h4>
                <p className="text-[10px] text-[#717b84]">
                  Water refills, extra broth or bill request.
                </p>
              </div>
              <button
                onClick={callService}
                className="rounded-lg border border-[#121619] px-3 py-1.5 text-xs font-bold text-[#121619] hover:bg-[#f2eee6]"
              >
                Call Staff
              </button>
            </div>
          </div>
        )}

        {/* VIEW 4: OFFERS */}
        {view === "offers" && (
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#121619]">
              Today&apos;s Table Deals & Privileges
            </h3>

            {[
              {
                title: "15% Off Midday Craft Ramen",
                code: "NORI15",
                detail: "Valid on all Tonkotsu and Miso ramen bowls between 12:00 PM – 4:30 PM.",
                badge: "Lunch Privilege",
              },
              {
                title: "Complimentary Uji Iced Matcha",
                code: "MATCHA2",
                detail: "Order any two main ramen or donburi bowls and get an authentic Uji tea.",
                badge: "Table Perk",
              },
              {
                title: "Yakitori Platter Special",
                code: "YAKI50",
                detail: "Enjoy 5 binchotan skewers with tare glaze for ৳550 with any beverage.",
                badge: "Chef Deal",
              },
            ].map((deal, i) => (
              <div
                key={i}
                className="rounded-xl border border-[#dedad0] bg-white p-3.5 shadow-2xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded bg-[#fbeeed] px-2 py-0.5 text-[9px] font-bold text-[#c82828]">
                    {deal.badge}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#121619] tracking-wider">
                    {deal.code}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-[#121619]">{deal.title}</h4>
                <p className="text-[11px] text-[#55606b] leading-relaxed">{deal.detail}</p>
                <button
                  onClick={() => navigate("menu")}
                  className="mt-1 text-xs font-bold text-[#1b4332] hover:underline"
                >
                  Order With Offer →
                </button>
              </div>
            ))}
          </div>
        )}

        {/* VIEW 5: REVIEWS */}
        {view === "reviews" && (
          <div className="space-y-3">
            {/* Overall Rating Card */}
            <div className="rounded-xl border border-[#dedad0] bg-white p-4 text-center shadow-2xs">
              <div className="text-3xl font-black font-serif text-[#121619]">4.9</div>
              <div className="mt-0.5 flex justify-center text-[#d4af37]">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="size-3.5 fill-current" />
                ))}
              </div>
              <p className="text-xs text-[#717b84] mt-1">Based on 1,840 verified table visits</p>

              {/* Flavor Profile Breakdown */}
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#f0ebe1] pt-3 text-[10px]">
                <div>
                  <span className="font-bold text-[#121619]">98%</span>
                  <p className="text-[#717b84]">Broth Depth</p>
                </div>
                <div>
                  <span className="font-bold text-[#121619]">96%</span>
                  <p className="text-[#717b84]">Chashu Tenderness</p>
                </div>
                <div>
                  <span className="font-bold text-[#121619]">95%</span>
                  <p className="text-[#717b84]">Fast Service</p>
                </div>
              </div>
            </div>

            {/* Individual Reviews */}
            <div className="space-y-2">
              {[
                {
                  name: "Tanvir H.",
                  tag: "Verified Diner · Table 04",
                  comment:
                    "The black garlic mayu oil changes everything. The broth has genuine collagen body. Ordering from the table took 15 seconds.",
                  time: "Yesterday",
                },
                {
                  name: "Farzana K.",
                  tag: "Verified Diner",
                  comment:
                    "A5 Wagyu Don was perfectly seared. The onsen egg broke beautifully over the rice. Will return with colleagues.",
                  time: "3 days ago",
                },
                {
                  name: "Emon R.",
                  tag: "Verified Diner",
                  comment:
                    "Authentic ceremonial matcha—not artificial powder. The skewers came piping hot from the charcoal grill.",
                  time: "Last week",
                },
              ].map((r, i) => (
                <div key={i} className="rounded-xl border border-[#dedad0] bg-white p-3 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-[#121619]">{r.name}</span>
                      <span className="ml-1.5 text-[9px] text-[#1b4332] font-semibold bg-[#e3eae5] px-1.5 py-0.2 rounded">
                        {r.tag}
                      </span>
                    </div>
                    <span className="text-[10px] text-[#9aa2aa]">{r.time}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#55606b] leading-relaxed">{r.comment}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* 3. STICKY BASKET DOCK IF CART CONTAINS DISHES */}
      {cartCount > 0 && view === "menu" && (
        <div className="fixed bottom-3 left-4 right-4 z-40">
          <div className="mx-auto flex max-w-lg items-center justify-between rounded-xl bg-[#121619] p-3 text-white shadow-xl border border-[#2b3036]">
            <div className="flex items-center gap-2.5">
              <span className="flex size-7 items-center justify-center rounded-lg bg-[#1b4332] text-xs font-bold text-white">
                {cartCount}
              </span>
              <div>
                <p className="text-[10px] text-[#a4abb2] uppercase">Table 04 Tab</p>
                <p className="text-sm font-black text-white">{money(cartSubtotal)}</p>
              </div>
            </div>

            <button
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-bold text-[#121619] hover:bg-[#ede8dc] transition-colors"
            >
              <span>Review Basket</span>
              <ArrowRight className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 4. ITEM DETAIL PREVIEW MODAL */}
      {activeItemDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-2xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-2xl border border-[#dedad0]">
            <div className="relative aspect-16/10 w-full rounded-xl overflow-hidden bg-[#e8e4db]">
              <Image
                src={activeItemDetail.image}
                alt={activeItemDetail.name}
                fill
                className="object-cover"
              />
              <button
                onClick={() => setActiveItemDetail(null)}
                className="absolute top-2 right-2 size-7 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-3">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-sm font-bold text-[#121619]">{activeItemDetail.name}</h3>
                  <p className="text-xs text-[#717b84] font-medium">{activeItemDetail.subLabel}</p>
                </div>
                <span className="text-sm font-bold text-[#121619]">
                  {money(activeItemDetail.price)}
                </span>
              </div>

              <p className="text-xs text-[#55606b] mt-2 leading-relaxed">
                {activeItemDetail.description}
              </p>

              {activeItemDetail.allergens && (
                <div className="mt-2.5 flex items-center gap-1.5 text-[10px] text-[#717b84]">
                  <span className="font-semibold">Allergens:</span>
                  <span>{activeItemDetail.allergens.join(", ")}</span>
                </div>
              )}

              <div className="mt-4 flex items-center gap-2">
                <button
                  onClick={() => {
                    updateQuantity(activeItemDetail.id, 1)
                    setActiveItemDetail(null)
                  }}
                  className="flex-1 rounded-xl bg-[#121619] py-2 text-xs font-bold text-white hover:bg-[#2b3137]"
                >
                  Add to Table Order ({money(activeItemDetail.price)})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. WI-FI CREDENTIAL MODAL */}
      {wifiOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-2xs">
          <div className="w-full max-w-xs rounded-2xl bg-white p-5 shadow-2xl border border-[#dedad0] text-center">
            <div className="flex justify-end">
              <button onClick={() => setWifiOpen(false)} className="text-[#717b84] hover:text-[#121619]">
                <X className="size-4" />
              </button>
            </div>

            <div className="size-10 mx-auto rounded-full bg-[#e3eae5] flex items-center justify-center text-[#1b4332]">
              <Wifi className="size-5" />
            </div>

            <h3 className="mt-2 text-sm font-bold text-[#121619]">Table 04 High-Speed Wi-Fi</h3>
            <p className="text-[11px] text-[#717b84] mt-0.5">Direct fiber link for guests</p>

            <div className="mt-3 p-3 rounded-xl bg-[#f5f3ec] border border-[#e4dfd5] text-xs text-left space-y-2">
              <div>
                <span className="text-[10px] text-[#717b84]">Network Name</span>
                <p className="font-bold text-[#121619]">NoriStone_Guest_5G</p>
              </div>
              <div className="flex justify-between items-center">
                <div>
                  <span className="text-[10px] text-[#717b84]">Password</span>
                  <p className="font-mono font-bold text-[#121619]">ramenandstone</p>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText("ramenandstone")
                    alert("Password copied to clipboard!")
                  }}
                  className="rounded bg-[#121619] px-2 py-1 text-[10px] font-bold text-white flex items-center gap-1"
                >
                  <Copy className="size-2.5" />
                  <span>Copy</span>
                </button>
              </div>
            </div>

            <button
              onClick={() => setWifiOpen(false)}
              className="mt-3 w-full rounded-xl bg-[#121619] py-2 text-xs font-bold text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* 6. ORDER SUBMISSION DRAWER */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-2xs">
          <div className="w-full max-w-lg mx-auto rounded-t-2xl bg-white p-4 shadow-2xl border-t border-[#dedad0] max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#f0ebe1] pb-2.5">
              <div className="flex items-center gap-2">
                <Receipt className="size-4 text-[#1b4332]" />
                <h3 className="text-sm font-bold text-[#121619]">Confirm Table 04 Order</h3>
              </div>
              <button onClick={() => setCartOpen(false)} className="p-1 text-[#717b84]">
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-2">
              {cartItems.map((item) => (
                <div key={item.id} className="flex items-center justify-between text-xs py-1">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[#121619] truncate">{item.name}</p>
                    <p className="text-[10px] text-[#717b84]">{money(item.price)} each</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex h-6 items-center rounded border border-[#dedad0]">
                      <button
                        onClick={() => updateQuantity(item.id, -1)}
                        className="size-5 flex items-center justify-center text-[#121619]"
                      >
                        <Minus className="size-2.5" />
                      </button>
                      <span className="w-5 text-center text-xs font-bold">
                        {quantities[item.id]}
                      </span>
                      <button
                        onClick={() => updateQuantity(item.id, 1)}
                        className="size-5 flex items-center justify-center text-[#121619]"
                      >
                        <Plus className="size-2.5" />
                      </button>
                    </div>
                    <span className="w-16 text-right font-bold text-[#121619]">
                      {money(item.price * quantities[item.id])}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#f0ebe1] pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-[#717b84]">
                <span>Food & Drinks Subtotal</span>
                <span>{money(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-[#717b84]">
                <span>Service Fee (5%)</span>
                <span>{money(Math.round(cartSubtotal * 0.05))}</span>
              </div>
              <div className="flex justify-between font-bold text-sm text-[#121619] pt-1 border-t border-[#f0ebe1]">
                <span>Total to Pay at Counter/Table</span>
                <span>{money(cartSubtotal + Math.round(cartSubtotal * 0.05))}</span>
              </div>

              <button
                onClick={() => {
                  setQuantities({})
                  setCartOpen(false)
                  navigate("orders")
                }}
                className="mt-3 w-full rounded-xl bg-[#121619] py-2.5 text-xs font-bold text-white shadow-md hover:bg-[#2b3137] transition-colors"
              >
                Send Order to Kitchen ({money(cartSubtotal + Math.round(cartSubtotal * 0.05))})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
