"use client"

import Image from "next/image"
import { useRouter } from "next/navigation"
import { useGSAP } from "@gsap/react"
import { gsap } from "gsap"
import {
  ArrowLeft,
  ArrowRight,
  BadgePercent,
  Check,
  Clock3,
  Copy,
  Gift,
  Heart,
  Home,
  Menu as MenuIcon,
  Minus,
  Music2,
  Plus,
  ShoppingBag,
  Star,
  UtensilsCrossed,
  Wifi,
  X,
} from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { useEffect, useMemo, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

gsap.registerPlugin(useGSAP)

type View = "home" | "menu" | "orders" | "reviews" | "offers"

type MenuItem = {
  id: number
  name: string
  description: string
  category: string
  price: number
  rating: number
  prep: string
  image: string
  tag?: string
}

const categories = [
  "All",
  "Popular",
  "Burgers",
  "Pasta",
  "Asian",
  "Healthy",
  "Dessert",
]

const menuItems: MenuItem[] = [
  {
    id: 1,
    name: "Smoky House Burger",
    description:
      "Double smashed beef, smoked cheddar, caramelized onion and house sauce.",
    category: "Burgers",
    price: 760,
    rating: 4.9,
    prep: "18 min",
    image:
      "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=85",
    tag: "Bestseller",
  },
  {
    id: 2,
    name: "Truffle Mushroom Pasta",
    description:
      "Silky cream sauce, roasted mushroom, parmesan and truffle oil.",
    category: "Pasta",
    price: 690,
    rating: 4.8,
    prep: "16 min",
    image:
      "https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=900&q=85",
    tag: "Chef's pick",
  },
  {
    id: 3,
    name: "Bangkok Basil Chicken",
    description:
      "Wok-tossed chicken, Thai basil, chilli, jasmine rice and a fried egg.",
    category: "Asian",
    price: 640,
    rating: 4.9,
    prep: "15 min",
    image:
      "https://images.unsplash.com/photo-1515003197210-e0cd71810b5f?auto=format&fit=crop&w=900&q=85",
    tag: "Spicy",
  },
  {
    id: 4,
    name: "Garden Burrata Salad",
    description:
      "Burrata, heirloom tomato, greens, basil oil and toasted seeds.",
    category: "Healthy",
    price: 580,
    rating: 4.7,
    prep: "10 min",
    image:
      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=85",
    tag: "Vegetarian",
  },
  {
    id: 5,
    name: "Hot Honey Pepperoni",
    description:
      "Stone-baked pizza, beef pepperoni, mozzarella and chilli honey.",
    category: "Popular",
    price: 890,
    rating: 4.8,
    prep: "20 min",
    image:
      "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=900&q=85",
    tag: "20% off",
  },
  {
    id: 6,
    name: "Burnt Basque Cheesecake",
    description:
      "Caramelized cheesecake with berry compote and sea salt cream.",
    category: "Dessert",
    price: 420,
    rating: 4.9,
    prep: "8 min",
    image:
      "https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=900&q=85",
    tag: "New",
  },
]

const money = (value: number) => `৳${value.toLocaleString("en-BD")}`

function BrandMark({ inverted = false }: { inverted?: boolean }) {
  return (
    <span
      className={cn(
        "grid size-14 place-items-center border text-xl font-black tracking-[-0.08em]",
        inverted
          ? "border-white/35 bg-white text-[#351522]"
          : "border-[#e51b70]/20 bg-[#e51b70] text-white"
      )}
    >
      <span className="flex items-baseline gap-0.5">
        S<span className="text-[10px]">&</span>S
      </span>
    </span>
  )
}

function LoadingScreen() {
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-[#351522] text-white">
      <div className="flex animate-[fade-in_0.45s_ease-out] flex-col items-center">
        <div className="animate-[pulse_1.15s_ease-in-out_infinite]">
          <BrandMark inverted />
        </div>
        <p className="mt-5 text-xl font-black tracking-[-0.04em]">
          Saffron & Salt
        </p>
        <p className="mt-1 text-[10px] font-bold tracking-[0.28em] text-white/50 uppercase">
          Kitchen · Table · Stories
        </p>
        <span className="mt-8 h-0.5 w-24 overflow-hidden bg-white/15">
          <span className="block h-full w-1/2 animate-[loading_1.1s_ease-in-out_infinite] bg-[#ffca4b]" />
        </span>
      </div>
    </div>
  )
}

export default function StoreOne({ view = "home" }: { view?: View }) {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [activeCategory, setActiveCategory] = useState("All")
  const [quantities, setQuantities] = useState<Record<number, number>>({})
  const [favorites, setFavorites] = useState<number[]>([2])
  const [cartOpen, setCartOpen] = useState(false)
  const [wifiOpen, setWifiOpen] = useState(false)
  const [storageReady, setStorageReady] = useState(false)
  const appRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const hasSeenLoading = window.sessionStorage.getItem("saffron-loading-seen")
    if (hasSeenLoading) {
      setLoading(false)
      return
    }

    const timer = window.setTimeout(() => {
      window.sessionStorage.setItem("saffron-loading-seen", "true")
      setLoading(false)
    }, 1250)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    try {
      const savedQuantities = window.localStorage.getItem("saffron-cart")
      const savedFavorites = window.localStorage.getItem("saffron-favorites")
      if (savedQuantities) setQuantities(JSON.parse(savedQuantities))
      if (savedFavorites) setFavorites(JSON.parse(savedFavorites))
    } catch {
      window.localStorage.removeItem("saffron-cart")
      window.localStorage.removeItem("saffron-favorites")
    } finally {
      setStorageReady(true)
    }
  }, [])

  useEffect(() => {
    if (!storageReady) return
    window.localStorage.setItem("saffron-cart", JSON.stringify(quantities))
    window.localStorage.setItem("saffron-favorites", JSON.stringify(favorites))
  }, [favorites, quantities, storageReady])

  const filteredItems = useMemo(() => {
    return menuItems.filter(
      (item) =>
        activeCategory === "All" ||
        (activeCategory === "Popular"
          ? item.rating >= 4.8
          : item.category === activeCategory)
    )
  }, [activeCategory])

  const cartItems = menuItems.filter((item) => (quantities[item.id] ?? 0) > 0)
  const cartCount = cartItems.reduce(
    (total, item) => total + quantities[item.id],
    0
  )
  const cartSubtotal = cartItems.reduce(
    (total, item) => total + item.price * quantities[item.id],
    0
  )

  const updateQuantity = (id: number, amount: number) => {
    setQuantities((current) => ({
      ...current,
      [id]: Math.max(0, (current[id] ?? 0) + amount),
    }))
  }

  const navigate = (next: View) => {
    const routes: Record<View, string> = {
      home: "/",
      menu: "/menu",
      orders: "/orders",
      reviews: "/reviews",
      offers: "/offers",
    }
    router.push(routes[next])
  }

  useGSAP(
    () => {
      if (loading) return

      const media = gsap.matchMedia()
      media.add(
        { reduceMotion: "(prefers-reduced-motion: reduce)" },
        (context) => {
          if (context.conditions?.reduceMotion) {
            gsap.set(".gsap-reveal", { clearProps: "all" })
            return
          }

          gsap.from(".gsap-reveal", {
            autoAlpha: 0,
            y: 18,
            duration: 0.62,
            stagger: 0.065,
            ease: "power3.out",
            clearProps: "all",
          })

          gsap.from(".product-card", {
            autoAlpha: 0,
            y: 24,
            scale: 0.985,
            duration: 0.55,
            stagger: 0.07,
            ease: "power3.out",
            clearProps: "all",
          })

          gsap.from(".route-card", {
            autoAlpha: 0,
            y: 22,
            duration: 0.55,
            stagger: 0.075,
            ease: "power3.out",
            clearProps: "all",
          })
        },
        appRef.current ?? undefined
      )

      return () => media.revert()
    },
    {
      scope: appRef,
      dependencies: [loading, view, activeCategory],
      revertOnUpdate: true,
    }
  )

  return (
    <main
      ref={appRef}
      className="min-h-screen bg-[#f6f3ef] pb-32 text-[#291d23]"
    >
      {loading && <LoadingScreen />}
      {!loading && (
        <>
          <div key={view}>
            {view === "home" && (
              <HomeView
                onExploreMenu={() => navigate("menu")}
                onOpenWifi={() => setWifiOpen(true)}
                onReviews={() => navigate("reviews")}
                onOffers={() => navigate("offers")}
              />
            )}
            {view === "menu" && (
              <MenuView
                activeCategory={activeCategory}
                setActiveCategory={setActiveCategory}
                items={filteredItems}
                quantities={quantities}
                favorites={favorites}
                updateQuantity={updateQuantity}
                toggleFavorite={(id) =>
                  setFavorites((current) =>
                    current.includes(id)
                      ? current.filter((itemId) => itemId !== id)
                      : [...current, id]
                  )
                }
              />
            )}
            {view === "orders" && (
              <OrdersView
                cartItems={cartItems}
                quantities={quantities}
                subtotal={cartSubtotal}
                onBrowse={() => navigate("menu")}
                onOpenCart={() => setCartOpen(true)}
              />
            )}
            {view === "reviews" && <ReviewsView />}
            {view === "offers" && (
              <OffersView onBack={() => navigate("home")} />
            )}
          </div>

          <FloatingNavigation
            view={view}
            cartCount={cartCount}
            onNavigate={navigate}
          />
          {cartCount > 0 && view === "menu" && (
            <button
              onClick={() => setCartOpen(true)}
              className="fixed right-4 bottom-28 z-30 flex items-center gap-3 bg-[#351522] px-4 py-3 text-white shadow-[0_12px_35px_rgba(53,21,34,0.28)] sm:right-8"
            >
              <span className="grid size-8 place-items-center bg-[#e51b70] text-sm font-black">
                {cartCount}
              </span>
              <span className="text-left">
                <span className="block text-[10px] text-white/55 uppercase">
                  Basket
                </span>
                <span className="text-sm font-black">
                  {money(cartSubtotal)}
                </span>
              </span>
              <ArrowRight className="size-4" />
            </button>
          )}
          {cartOpen && (
            <CartDrawer
              items={cartItems}
              quantities={quantities}
              subtotal={cartSubtotal}
              updateQuantity={updateQuantity}
              onClose={() => setCartOpen(false)}
            />
          )}
          {wifiOpen && <WifiModal onClose={() => setWifiOpen(false)} />}
        </>
      )}
    </main>
  )
}

function HomeView({
  onExploreMenu,
  onOpenWifi,
  onReviews,
  onOffers,
}: {
  onExploreMenu: () => void
  onOpenWifi: () => void
  onReviews: () => void
  onOffers: () => void
}) {
  const actions = [
    {
      title: "Explore menu",
      detail: "Browse all dishes",
      icon: UtensilsCrossed,
      accent: "bg-[#e51b70] text-white",
      action: onExploreMenu,
    },
    {
      title: "Wi-Fi password",
      detail: "Connect at your table",
      icon: Wifi,
      accent: "bg-[#e4f2ed] text-[#126b58]",
      action: onOpenWifi,
    },
    {
      title: "Customer reviews",
      detail: "4.8 from 2,400 guests",
      icon: Star,
      accent: "bg-[#fff0c9] text-[#9a6000]",
      action: onReviews,
    },
    {
      title: "Offers & discounts",
      detail: "See today's table deals",
      icon: Gift,
      accent: "bg-[#e9e5f8] text-[#554699]",
      action: onOffers,
    },
  ]

  return (
    <>
      <section className="relative h-[34svh] max-h-[340px] min-h-[280px] overflow-hidden bg-[#351522] text-white">
        <Image
          src="https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1800&q=90"
          alt="Saffron and Salt restaurant dining room"
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#241017]/55 via-[#351522]/25 to-[#351522]" />
        <div className="relative mx-auto flex h-full max-w-6xl flex-col px-5 py-5 md:px-8 md:py-6">
          <div className="flex items-center justify-between">
            <div className="gsap-reveal flex items-center gap-3">
              <BrandMark inverted />
              <div>
                <p className="text-lg font-black tracking-[-0.04em]">
                  Saffron & Salt
                </p>
                <p className="text-[10px] font-bold tracking-[0.18em] text-white/60 uppercase">
                  Modern dining · Dhaka
                </p>
              </div>
            </div>
          </div>

          <div className="gsap-reveal mt-auto max-w-xl">
            <h1 className="text-3xl leading-[0.96] font-black tracking-[-0.05em] md:text-5xl">
              Eat something <span className="text-[#ffca4b]">wonderful.</span>
            </h1>
            <p className="mt-3 max-w-md text-xs leading-5 text-white/72 md:text-sm">
              Explore the menu and order whenever you&apos;re ready.
            </p>
            <Button
              onClick={onExploreMenu}
              size="lg"
              className="mt-4 h-10 rounded-none bg-[#e51b70] px-5 font-black text-white hover:bg-[#c91460]"
            >
              Explore menu <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <section
          className="-mt-1 border-b border-black/10 py-10 md:py-14"
          aria-labelledby="guest-actions-title"
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold tracking-[0.18em] text-[#e51b70] uppercase">
                At your service
              </p>
              <h2
                id="guest-actions-title"
                className="mt-2 text-3xl font-black tracking-[-0.04em] md:text-4xl"
              >
                What would you like?
              </h2>
            </div>
            <p className="hidden max-w-xs text-right text-sm leading-6 text-[#786b71] md:block">
              Everything you need during your visit, right from your table.
            </p>
          </div>
          <div className="mt-7 grid gap-px bg-black/10 sm:grid-cols-2">
            {actions.map((action) => (
              <button
                key={action.title}
                onClick={action.action}
                className="gsap-reveal group flex min-h-28 items-center gap-4 bg-[#f6f3ef] p-5 text-left transition hover:bg-white"
              >
                <span
                  className={cn(
                    "grid size-12 shrink-0 place-items-center",
                    action.accent
                  )}
                >
                  <action.icon className="size-5" />
                </span>
                <span className="flex-1">
                  <span className="block text-base font-black">
                    {action.title}
                  </span>
                  <span className="mt-1 block text-xs text-[#7d7076]">
                    {action.detail}
                  </span>
                </span>
                <ArrowRight className="size-4 text-[#aa9da3] transition group-hover:translate-x-1 group-hover:text-[#e51b70]" />
              </button>
            ))}
          </div>
        </section>

        <section className="gsap-reveal grid border-b border-black/10 py-10 md:grid-cols-[1.15fr_0.85fr] md:py-14">
          <div className="relative min-h-72 overflow-hidden">
            <Image
              src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=85"
              alt="Colorful signature dishes"
              fill
              sizes="(max-width: 768px) 100vw, 60vw"
              className="object-cover"
            />
            <span className="absolute top-4 left-4 bg-[#ffca4b] px-3 py-2 text-[10px] font-black tracking-[0.16em] uppercase">
              Tonight's offer
            </span>
          </div>
          <div className="flex flex-col justify-center bg-[#351522] p-7 text-white md:p-10">
            <p className="text-xs font-bold tracking-[0.18em] text-[#ffca4b] uppercase">
              Made for the table
            </p>
            <h2 className="mt-3 text-3xl leading-none font-black tracking-[-0.04em]">
              Second shared plate, 20% off.
            </h2>
            <p className="mt-4 text-sm leading-6 text-white/65">
              Order any two sharing plates before 7 PM and enjoy 20% off the
              second. Use TABLE20.
            </p>
            <button
              onClick={onOffers}
              className="mt-6 flex w-fit items-center gap-2 border-b border-white/50 pb-1 text-sm font-black"
            >
              See offer details <ArrowRight className="size-4" />
            </button>
          </div>
        </section>

        <SocialSection />
      </div>
    </>
  )
}

function PageIntro({
  eyebrow,
  title,
  onBack,
}: {
  eyebrow: string
  title: string
  onBack: () => void
}) {
  return (
    <header className="gsap-reveal flex items-start gap-4 border-b border-black/10 pb-7">
      <button
        onClick={onBack}
        className="mt-0.5 grid size-10 shrink-0 place-items-center border border-black/10 bg-white transition hover:border-[#e51b70] hover:text-[#e51b70]"
        aria-label="Back to home"
      >
        <ArrowLeft className="size-4" />
      </button>
      <div>
        <p className="text-[10px] font-bold tracking-[0.18em] text-[#e51b70] uppercase sm:text-xs">
          {eyebrow}
        </p>
        <h1 className="mt-1 text-3xl font-black tracking-[-0.05em] md:text-5xl">
          {title}
        </h1>
      </div>
    </header>
  )
}

const guestReviews = [
  {
    name: "Nadia Rahman",
    date: "2 days ago",
    rating: 5,
    text: "The basil chicken was full of flavor, and the team made our anniversary dinner feel genuinely special.",
    detail: "Dinner · Couple",
    tone: "bg-[#351522] text-white",
    avatar:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=85",
    dishImage:
      "https://images.unsplash.com/photo-1515003197210-e0cd71810b5f?auto=format&fit=crop&w=900&q=85",
    dishName: "Bangkok Basil Chicken",
  },
  {
    name: "Tareq Ahmed",
    date: "1 week ago",
    rating: 5,
    text: "Fast table service and the QR ordering was effortless. The hot honey pepperoni is the one to get.",
    detail: "Lunch · Friends",
    tone: "bg-[#fff0c9] text-[#291d23]",
    avatar:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=85",
    dishImage:
      "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=900&q=85",
    dishName: "Hot Honey Pepperoni",
  },
  {
    name: "Samia Chowdhury",
    date: "2 weeks ago",
    rating: 4,
    text: "Beautiful dining room, thoughtful plating and a really good vegetarian selection. We will be back.",
    detail: "Dinner · Family",
    tone: "bg-white text-[#291d23]",
    avatar:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=85",
    dishImage:
      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=85",
    dishName: "Garden Burrata Salad",
  },
  {
    name: "Rafi Islam",
    date: "3 weeks ago",
    rating: 5,
    text: "The staff handled our large group brilliantly. The sharing plates arrived together and everything felt fresh.",
    detail: "Celebration · Group",
    tone: "bg-[#e4f2ed] text-[#174d42]",
    avatar:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=240&q=85",
    dishImage:
      "https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=900&q=85",
    dishName: "Truffle Mushroom Pasta",
  },
]

function ReviewsView() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-7 md:px-8 md:pt-10">
      <section className="gsap-reveal grid gap-6 border-b border-black/10 pb-8 md:grid-cols-[0.75fr_1.25fr] md:pb-10">
        <div className="bg-[#e51b70] p-7 text-white">
          <p className="text-6xl font-black tracking-[-0.07em]">4.8</p>
          <div className="mt-3 flex gap-1" aria-label="4.8 out of 5 stars">
            {Array.from({ length: 5 }).map((_, index) => (
              <Star key={index} className="size-4 fill-[#ffca4b] text-[#ffca4b]" />
            ))}
          </div>
          <p className="mt-4 text-sm text-white/75">Based on 2,400 guest reviews</p>
        </div>
        <div className="space-y-3 py-1">
          {[5, 4, 3, 2, 1].map((star, index) => (
            <div key={star} className="flex items-center gap-3 text-xs font-bold">
              <span className="w-7">{star} ★</span>
              <span className="h-2 flex-1 bg-black/8">
                <span
                  className="block h-full bg-[#e51b70]"
                  style={{ width: `${[86, 10, 3, 1, 0.5][index]}%` }}
                />
              </span>
              <span className="w-8 text-right text-[#84777d]">
                {[86, 10, 3, 1, 0.5][index]}%
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="py-8 md:py-12">
        <div className="grid gap-4 sm:grid-cols-2">
          {guestReviews.map((review) => (
            <article
              key={review.name}
              className={cn("route-card overflow-hidden", review.tone)}
            >
              <div className="relative aspect-[16/9] overflow-hidden">
                <Image
                  src={review.dishImage}
                  alt={review.dishName}
                  fill
                  sizes="(max-width: 640px) 100vw, 50vw"
                  className="object-cover transition duration-500 hover:scale-105"
                />
                <span className="absolute bottom-3 left-3 bg-white px-3 py-2 text-[10px] font-black text-[#291d23]">
                  {review.dishName}
                </span>
              </div>
              <div className="flex min-h-72 flex-col p-6">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex gap-1">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star
                        key={index}
                        className={cn(
                          "size-3.5",
                          index < review.rating
                            ? "fill-[#efa600] text-[#efa600]"
                            : "text-current opacity-20"
                        )}
                      />
                    ))}
                  </div>
                  <span className="text-[10px] font-bold opacity-55 uppercase">
                    {review.date}
                  </span>
                </div>
                <blockquote className="mt-6 flex-1 text-xl leading-7 font-black tracking-[-0.025em]">
                  “{review.text}”
                </blockquote>
                <div className="mt-7 flex items-center gap-3 border-t border-current/15 pt-4">
                  <div className="relative size-11 shrink-0 overflow-hidden rounded-full border-2 border-current/15">
                    <Image
                      src={review.avatar}
                      alt={review.name}
                      fill
                      sizes="44px"
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-sm font-black">{review.name}</p>
                    <p className="mt-1 text-[10px] font-bold opacity-55 uppercase">
                      {review.detail}
                    </p>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}

function OffersView({ onBack }: { onBack: () => void }) {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-8 md:px-8 md:pt-12">
      <PageIntro eyebrow="Made for sharing" title="Offers & combos" onBack={onBack} />

      <section className="grid gap-4 py-8 md:grid-cols-2 md:py-10">
        <article className="route-card relative min-h-[380px] overflow-hidden md:col-span-2">
          <Image
            src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1600&q=85"
            alt="A table filled with sharing dishes"
            fill
            sizes="(max-width: 768px) 100vw, 1200px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#28131d] via-[#28131d]/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 text-white md:p-9">
            <span className="bg-[#ffca4b] px-3 py-2 text-[10px] font-black tracking-[0.16em] text-[#291d23] uppercase">
              Most popular
            </span>
            <h2 className="mt-5 max-w-xl text-3xl leading-none font-black tracking-[-0.045em] md:text-5xl">
              The Big Table Combo
            </h2>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
              <p className="max-w-xl text-sm leading-6 text-white/72">
                Two mains, one sharing plate, two drinks and dessert for four.
              </p>
              <p className="text-2xl font-black">৳2,490</p>
            </div>
          </div>
        </article>

        <article className="route-card flex min-h-72 flex-col justify-between bg-[#351522] p-7 text-white">
          <div className="flex items-start justify-between">
            <BadgePercent className="size-8 text-[#ffca4b]" />
            <span className="border border-white/20 px-3 py-1.5 text-[10px] font-bold uppercase">
              4–7 PM
            </span>
          </div>
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-[#ffca4b] uppercase">
              Early table
            </p>
            <h2 className="mt-2 text-3xl font-black tracking-[-0.04em]">
              20% off a second plate
            </h2>
            <p className="mt-3 text-sm leading-6 text-white/60">
              Pick any two sharing plates. Use TABLE20 when ordering.
            </p>
          </div>
        </article>

        <article className="route-card grid min-h-72 grid-cols-[1fr_0.9fr] overflow-hidden bg-[#ffca4b]">
          <div className="flex flex-col justify-between p-6">
            <span className="w-fit bg-[#291d23] px-2.5 py-1.5 text-[9px] font-black tracking-[0.14em] text-white uppercase">
              Lunch combo
            </span>
            <div>
              <h2 className="text-3xl leading-none font-black tracking-[-0.04em]">
                Fast lunch, full flavor.
              </h2>
              <p className="mt-3 text-sm font-bold">Main + drink · ৳690</p>
            </div>
          </div>
          <div className="relative min-h-full">
            <Image
              src="https://images.unsplash.com/photo-1515003197210-e0cd71810b5f?auto=format&fit=crop&w=800&q=85"
              alt="Lunch combo"
              fill
              sizes="40vw"
              className="object-cover"
            />
          </div>
        </article>

        <article className="route-card border border-[#e51b70]/25 bg-[#fff8fb] p-7 md:col-span-2">
          <div className="grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <p className="text-xs font-bold tracking-[0.16em] text-[#e51b70] uppercase">
                Sweet finish
              </p>
              <h2 className="mt-2 text-3xl font-black tracking-[-0.04em]">
                Dessert is on us.
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-[#766970]">
                Spend ৳3,000 or more and receive one Burnt Basque Cheesecake for the table.
              </p>
            </div>
            <div className="flex items-baseline gap-2 border-l-4 border-[#e51b70] pl-5">
              <span className="text-5xl font-black tracking-[-0.06em]">FREE</span>
              <span className="text-xs font-bold text-[#e51b70] uppercase">today</span>
            </div>
          </div>
        </article>
      </section>

      <SocialSection className="border-t border-black/10" />
    </div>
  )
}

function MenuView({
  activeCategory,
  setActiveCategory,
  items,
  quantities,
  favorites,
  updateQuantity,
  toggleFavorite,
}: {
  activeCategory: string
  setActiveCategory: (value: string) => void
  items: MenuItem[]
  quantities: Record<number, number>
  favorites: number[]
  updateQuantity: (id: number, amount: number) => void
  toggleFavorite: (id: number) => void
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 md:px-8 md:pt-12">
      <div className="gsap-reveal pb-6 md:pb-8">
        <p className="text-[10px] font-bold tracking-[0.18em] text-[#e51b70] uppercase sm:text-xs">
          From our kitchen
        </p>
        <h1 className="mt-1 text-3xl font-black tracking-[-0.05em] md:text-5xl">
          Explore our menu
        </h1>
      </div>
      <div className="gsap-reveal -mx-4 no-scrollbar flex gap-2 overflow-x-auto border-b border-black/10 px-4 py-4 md:mx-0 md:px-0">
        {categories.map((category) => (
          <button
            key={category}
            onClick={() => setActiveCategory(category)}
            className={cn(
              "shrink-0 border px-4 py-2 text-xs font-black",
              activeCategory === category
                ? "border-[#e51b70] bg-[#e51b70] text-white"
                : "border-black/10 bg-transparent text-[#65585f]"
            )}
          >
            {category}
          </button>
        ))}
      </div>
      <div className="gsap-reveal flex items-end justify-between pt-7">
        <h2 className="text-2xl font-black tracking-[-0.04em]">
          {activeCategory === "All" ? "All dishes" : activeCategory}
        </h2>
        <span className="hidden items-center gap-1.5 text-xs text-[#7c6e75] sm:flex">
          <Clock3 className="size-3.5" /> 15–20 min average
        </span>
      </div>
      {items.length ? (
        <div className="mt-5 grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-3">
          {items.map((item, index) => (
            <MenuCard
              key={item.id}
              item={item}
              quantity={quantities[item.id] ?? 0}
              favorite={favorites.includes(item.id)}
              updateQuantity={updateQuantity}
              toggleFavorite={toggleFavorite}
              index={index}
            />
          ))}
        </div>
      ) : (
        <div className="mt-6 border border-dashed border-black/20 bg-white py-16 text-center">
          <p className="mt-4 font-black">No dishes found</p>
          <button
            onClick={() => setActiveCategory("All")}
            className="mt-4 text-sm font-black text-[#e51b70]"
          >
            Show all dishes
          </button>
        </div>
      )}
    </div>
  )
}

function MenuCard({
  item,
  quantity,
  favorite,
  updateQuantity,
  toggleFavorite,
  index,
}: {
  item: MenuItem
  quantity: number
  favorite: boolean
  updateQuantity: (id: number, amount: number) => void
  toggleFavorite: (id: number) => void
  index: number
}) {
  return (
    <article
      className="product-card border border-black/8 bg-white transition-shadow hover:shadow-[0_16px_40px_rgba(45,25,34,0.12)]"
      data-product-index={index}
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <Image
          src={item.image}
          alt={item.name}
          fill
          sizes="(max-width: 640px) 50vw, 33vw"
          className="object-cover transition duration-500 hover:scale-105"
        />
        {item.tag && (
          <span className="absolute top-2 left-2 bg-white px-2 py-1 text-[9px] font-black text-[#e51b70] sm:top-3 sm:left-3 sm:px-2.5 sm:py-1.5 sm:text-[10px]">
            {item.tag}
          </span>
        )}
        <button
          onClick={() => toggleFavorite(item.id)}
          className="absolute top-2 right-2 grid size-8 place-items-center bg-white sm:top-3 sm:right-3 sm:size-9"
          aria-label={
            favorite
              ? `Remove ${item.name} from favorites`
              : `Add ${item.name} to favorites`
          }
        >
          <Heart
            className={cn(
              "size-4",
              favorite && "fill-[#e51b70] text-[#e51b70]"
            )}
          />
        </button>
      </div>
      <div className="p-3 sm:p-4">
        <div className="flex items-start justify-between gap-1.5 sm:gap-3">
          <h3 className="text-sm leading-4 font-black sm:text-base sm:leading-5">
            {item.name}
          </h3>
          <span className="flex shrink-0 items-center gap-0.5 text-[10px] font-black sm:text-xs">
            <Star className="size-3 fill-[#efa600] text-[#efa600]" />{" "}
            {item.rating}
          </span>
        </div>
        <p className="mt-2 line-clamp-2 min-h-8 text-[10px] leading-4 text-[#766970] sm:min-h-10 sm:text-xs sm:leading-5">
          {item.description}
        </p>
        <div className="mt-3 flex items-end justify-between gap-1 sm:mt-5">
          <div>
            <p className="text-sm font-black sm:text-base">
              {money(item.price)}
            </p>
            <p className="mt-0.5 text-[10px] text-[#887b81]">{item.prep}</p>
          </div>
          {quantity === 0 ? (
            <Button
              onClick={() => updateQuantity(item.id, 1)}
              className="h-8 rounded-none bg-[#e51b70] px-2.5 text-xs font-black text-white hover:bg-[#c91460] sm:h-9 sm:px-4"
            >
              Add <Plus className="size-3.5" />
            </Button>
          ) : (
            <div className="flex items-center border border-[#e51b70] text-[#e51b70]">
              <button
                onClick={() => updateQuantity(item.id, -1)}
                className="grid size-8 place-items-center"
                aria-label={`Remove one ${item.name}`}
              >
                <Minus className="size-3.5" />
              </button>
              <span className="w-7 text-center text-xs font-black">
                {quantity}
              </span>
              <button
                onClick={() => updateQuantity(item.id, 1)}
                className="grid size-8 place-items-center"
                aria-label={`Add another ${item.name}`}
              >
                <Plus className="size-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

function OrdersView({
  cartItems,
  quantities,
  subtotal,
  onBrowse,
  onOpenCart,
}: {
  cartItems: MenuItem[]
  quantities: Record<number, number>
  subtotal: number
  onBrowse: () => void
  onOpenCart: () => void
}) {
  return (
    <div className="mx-auto max-w-3xl px-5 pt-10 md:px-8 md:pt-16">
      <div className="flex items-center gap-3 border-b border-black/10 pb-6">
        <BrandMark />
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[#e51b70] uppercase">
            Order history
          </p>
          <h1 className="text-3xl font-black tracking-[-0.04em]">
            Your orders
          </h1>
        </div>
      </div>
      {cartItems.length ? (
        <div className="py-8">
          <div className="border border-black/10 bg-white p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold tracking-[0.15em] text-[#e51b70] uppercase">
                  Draft order
                </p>
                <h2 className="mt-1 text-xl font-black">Ready when you are</h2>
              </div>
              <ShoppingBag className="size-6 text-[#e51b70]" />
            </div>
            <div className="mt-6 space-y-3">
              {cartItems.map((item) => (
                <div
                  key={item.id}
                  className="flex justify-between border-t border-black/8 pt-3 text-sm"
                >
                  <span>
                    <b>{quantities[item.id]}×</b> {item.name}
                  </span>
                  <b>{money(item.price * quantities[item.id])}</b>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-between border-t border-black/15 pt-4 font-black">
              <span>Subtotal</span>
              <span>{money(subtotal)}</span>
            </div>
            <Button
              onClick={onOpenCart}
              className="mt-5 h-11 w-full rounded-none bg-[#e51b70] font-black text-white hover:bg-[#c91460]"
            >
              Review order <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="py-24 text-center">
          <span className="mx-auto grid size-16 place-items-center border border-black/10 bg-white">
            <ShoppingBag className="size-6 text-[#a99ba2]" />
          </span>
          <h2 className="mt-5 text-2xl font-black">No orders yet</h2>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-[#776a70]">
            Browse the menu and add something delicious for your table.
          </p>
          <Button
            onClick={onBrowse}
            className="mt-6 rounded-none bg-[#e51b70] px-6 font-black text-white hover:bg-[#c91460]"
          >
            Explore menu
          </Button>
        </div>
      )}
    </div>
  )
}

function FloatingNavigation({
  view,
  cartCount,
  onNavigate,
}: {
  view: View
  cartCount: number
  onNavigate: (view: View) => void
}) {
  const navRef = useRef<HTMLElement>(null)
  const indicatorRef = useRef<HTMLSpanElement>(null)
  const activeView =
    view === "menu" ? "menu" : view === "orders" ? "orders" : "home"
  const activeIndex = activeView === "home" ? 0 : activeView === "menu" ? 1 : 2

  useGSAP(
    () => {
      gsap.to(indicatorRef.current, {
        xPercent: activeIndex * 100,
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : 0.42,
        ease: "power3.inOut",
        overwrite: "auto",
      })
    },
    { scope: navRef, dependencies: [activeIndex] }
  )

  const items = [
    { id: "home" as const, label: "Home", icon: Home },
    { id: "menu" as const, label: "Menu", icon: MenuIcon },
    { id: "orders" as const, label: "Orders", icon: ShoppingBag },
  ]
  return (
    <nav
      ref={navRef}
      aria-label="Store navigation"
      className="floating-nav fixed bottom-[max(1.75rem,env(safe-area-inset-bottom))] left-1/2 z-40 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-[1.6rem] border border-white/20 bg-black/10 p-1.5 shadow-[0_16px_45px_rgba(43,24,33,0.18)] backdrop-blur-xs"
    >
      <div className="relative grid grid-cols-3">
        <span
          ref={indicatorRef}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 rounded-[1.1rem] bg-[#351522]"
        />
        {items.map((item) => {
          const active = item.id === activeView
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative z-10 flex h-13 items-center justify-center gap-2 rounded-[1.1rem] px-3 text-xs font-black transition-colors",
                active ? "text-white" : "text-black hover:bg-black/5"
              )}
            >
              <span className="relative">
                <item.icon className="size-[18px]" />
                {item.id === "orders" && cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 grid size-4 place-items-center bg-[#e51b70] text-[9px] text-white">
                    {cartCount}
                  </span>
                )}
              </span>
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}

function WifiModal({ onClose }: { onClose: () => void }) {
  const modalRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLElement>(null)
  const [copied, setCopied] = useState(false)
  const networkName = "Saffron & Salt Guest"
  const password = "saffron2026"
  const wifiValue = `WIFI:T:WPA;S:${networkName};P:${password};;`

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [onClose])

  const { contextSafe } = useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
      gsap.from(modalRef.current, {
        autoAlpha: 0,
        duration: 0.22,
        ease: "power2.out",
      })
      gsap.from(cardRef.current, {
        autoAlpha: 0,
        y: 30,
        scale: 0.97,
        duration: 0.44,
        ease: "power3.out",
      })
    },
    { scope: modalRef }
  )

  const closeAnimated = contextSafe(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onClose()
      return
    }
    gsap
      .timeline({ onComplete: onClose })
      .to(cardRef.current, {
        autoAlpha: 0,
        y: 20,
        scale: 0.98,
        duration: 0.24,
        ease: "power2.in",
      })
      .to(modalRef.current, { autoAlpha: 0, duration: 0.16 }, "<0.05")
  })

  const copyPassword = async () => {
    await navigator.clipboard.writeText(password)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div
      ref={modalRef}
      className="fixed inset-0 z-[60] grid place-items-center bg-[#25131c]/55 p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wifi-title"
    >
      <button
        className="absolute inset-0"
        aria-label="Close Wi-Fi details"
        onClick={closeAnimated}
      />
      <section
        ref={cardRef}
        className="relative w-full max-w-sm bg-[#f6f3ef] p-6 shadow-[0_24px_80px_rgba(35,16,25,0.35)]"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-[#e51b70] uppercase">
              Guest Wi-Fi
            </p>
            <h2 id="wifi-title" className="mt-1 text-2xl font-black tracking-[-0.04em]">
              Scan to connect
            </h2>
          </div>
          <button
            onClick={closeAnimated}
            className="grid size-10 place-items-center border border-black/10 bg-white"
            aria-label="Close Wi-Fi details"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-6 grid place-items-center bg-white p-6">
          <QRCodeSVG
            value={wifiValue}
            size={210}
            level="H"
            bgColor="#ffffff"
            fgColor="#351522"
            title="Saffron and Salt guest Wi-Fi QR code"
            className="h-auto w-full max-w-[210px]"
          />
        </div>
        <p className="mt-4 text-center text-xs leading-5 text-[#786b71]">
          Open your camera and scan the code to join automatically.
        </p>

        <div className="mt-5 border border-black/10 bg-white p-4">
          <div className="flex items-center justify-between gap-3 border-b border-black/8 pb-3">
            <span className="text-[10px] font-bold text-[#887b81] uppercase">Network</span>
            <span className="text-sm font-black">{networkName}</span>
          </div>
          <div className="flex items-center justify-between gap-3 pt-3">
            <div>
              <span className="block text-[10px] font-bold text-[#887b81] uppercase">Password</span>
              <span className="mt-1 block text-sm font-black">{password}</span>
            </div>
            <button
              onClick={copyPassword}
              className="flex items-center gap-2 bg-[#351522] px-3 py-2 text-xs font-black text-white"
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

function CartDrawer({
  items,
  quantities,
  subtotal,
  updateQuantity,
  onClose,
}: {
  items: MenuItem[]
  quantities: Record<number, number>
  subtotal: number
  updateQuantity: (id: number, amount: number) => void
  onClose: () => void
}) {
  const drawerRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const { contextSafe } = useGSAP(
    () => {
      const media = gsap.matchMedia()
      media.add(
        { reduceMotion: "(prefers-reduced-motion: reduce)" },
        (context) => {
          if (context.conditions?.reduceMotion) return
          gsap.from(drawerRef.current, {
            autoAlpha: 0,
            duration: 0.25,
            ease: "power2.out",
          })
          gsap.from(panelRef.current, {
            yPercent: 100,
            duration: 0.48,
            ease: "power3.out",
          })
        },
        drawerRef.current ?? undefined
      )
      return () => media.revert()
    },
    { scope: drawerRef }
  )

  const closeAnimated = contextSafe(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onClose()
      return
    }

    gsap
      .timeline({ onComplete: onClose })
      .to(panelRef.current, {
        yPercent: 100,
        duration: 0.34,
        ease: "power2.in",
      })
      .to(drawerRef.current, { autoAlpha: 0, duration: 0.2 }, "<0.08")
  })

  return (
    <div
      ref={drawerRef}
      className="fixed inset-0 z-50 flex items-end justify-end bg-[#25131c]/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-title"
    >
      <button
        className="absolute inset-0"
        aria-label="Close basket"
        onClick={closeAnimated}
      />
      <section
        ref={panelRef}
        className="relative max-h-[88vh] w-full overflow-y-auto bg-[#f6f3ef] p-5 shadow-2xl sm:m-4 sm:max-w-md"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-[#e51b70] uppercase">
              Current basket
            </p>
            <h2 id="cart-title" className="text-2xl font-black">
              Your order
            </h2>
          </div>
          <button
            onClick={closeAnimated}
            className="grid size-10 place-items-center border border-black/10 bg-white"
            aria-label="Close basket"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="mt-6 space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-3 border border-black/8 bg-white p-3"
            >
              <div className="relative size-14 shrink-0 overflow-hidden">
                <Image
                  src={item.image}
                  alt=""
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-black">{item.name}</h3>
                <p className="mt-1 text-xs font-bold text-[#e51b70]">
                  {money(item.price * quantities[item.id])}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => updateQuantity(item.id, -1)}
                  aria-label={`Remove one ${item.name}`}
                >
                  <Minus className="size-4" />
                </button>
                <span className="w-4 text-center text-sm font-black">
                  {quantities[item.id]}
                </span>
                <button
                  onClick={() => updateQuantity(item.id, 1)}
                  aria-label={`Add one ${item.name}`}
                >
                  <Plus className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 flex justify-between border-t border-black/10 pt-5 font-black">
          <span>Total</span>
          <span>{money(subtotal)}</span>
        </div>
        <Button className="mt-5 h-12 w-full rounded-none bg-[#e51b70] font-black text-white hover:bg-[#c91460]">
          Continue to order <ArrowRight className="size-4" />
        </Button>
      </section>
    </div>
  )
}

function SocialSection({ className }: { className?: string }) {
  return (
    <section className={cn("gsap-reveal py-11 text-center md:py-16", className)}>
      <p className="text-xs font-bold tracking-[0.2em] text-[#e51b70] uppercase">
        Find us online
      </p>
      <h2 className="mt-2 text-2xl font-black tracking-[-0.03em]">
        Follow the kitchen stories
      </h2>
      <div className="mt-6 flex justify-center gap-3">
        <SocialLink href="https://www.instagram.com" label="Open Instagram">
          <span className="text-xs font-black">IG</span>
        </SocialLink>
        <SocialLink href="https://www.facebook.com" label="Open Facebook">
          <span className="text-lg font-black">f</span>
        </SocialLink>
        <SocialLink href="https://www.tiktok.com" label="Open TikTok">
          <Music2 className="size-5" />
        </SocialLink>
      </div>
      <p className="mt-7 text-xs text-[#8a7d83]">
        House-made food · Gulshan, Dhaka · Open daily until 11:30 PM
      </p>
    </section>
  )
}

function SocialLink({
  href,
  label,
  children,
}: {
  href: string
  label: string
  children: React.ReactNode
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      className="grid size-12 place-items-center border border-black/10 bg-white transition hover:-translate-y-1 hover:border-[#e51b70] hover:text-[#e51b70]"
    >
      {children}
    </a>
  )
}
