"use client"

import * as React from "react"
import Link from "next/link"
import {
  BellRing,
  ChevronRight,
  Gift,
  Heart,
  LogIn,
  MapPin,
  ReceiptText,
  RotateCcw,
  Tag,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

import { InitialAvatar, STORE_CARD } from "../common/ui"
import { LOCALE_LABELS, type Locale } from "@/lib/storefront/locales"
import {
  favoritesStore,
  guestStore,
  setGuestContact,
  useFavorites,
  useGuest,
  useLocale,
  useLoyalty,
} from "@/lib/storefront/state"
import {
  LEGACY_STOREFRONT_PREFIX,
  STOREFRONT_STORAGE_PREFIX,
} from "@/lib/storefront/storage"
import { useStorefrontOrders } from "@/components/storefront/queries/orders"

const LINKS = [
  { href: "/store-7/orders", label: "My orders", icon: ReceiptText },
  { href: "/store-7/favorites", label: "Favourites", icon: Heart },
  { href: "/store-7/addresses", label: "Delivery addresses", icon: MapPin },
  { href: "/store-7/loyalty", label: "Loyalty card", icon: Gift },
  { href: "/store-7/offers", label: "Offers & promo codes", icon: Tag },
]

/** Guest profile — progressive identity, stats, links and preferences. */
export function ProfileView() {
  const guest = useGuest()
  const loyalty = useLoyalty()
  const favorites = useFavorites()
  const orders = useStorefrontOrders()
  const { locale, t, setLocale } = useLocale()
  const [signInOpen, setSignInOpen] = React.useState(false)
  const [resetOpen, setResetOpen] = React.useState(false)

  const orderCount = (orders.data ?? []).length
  const displayName = guest.name.trim() || t("guest.label")

  function resetDemoData() {
    try {
      const keys = Object.keys(window.localStorage).filter(
        (key) =>
          key.startsWith(STOREFRONT_STORAGE_PREFIX) ||
          key.startsWith(LEGACY_STOREFRONT_PREFIX)
      )
      for (const key of keys) window.localStorage.removeItem(key)
      guestStore.set({ visitorId: "", name: "", phone: "", email: "" })
      favoritesStore.set([])
      window.location.reload()
    } catch {
      toast.error("Couldn't reset local data")
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-3">
        <InitialAvatar name={displayName} size={56} />
        <div className="min-w-0">
          <h1 className="truncate text-[20px] font-extrabold tracking-tight text-[var(--store-ink)]">
            {displayName}
          </h1>
          <p className="text-[11px] text-[var(--store-muted)]">
            {guest.phone || "Guest session"} · ID{" "}
            <span className="font-mono">
              {guest.visitorId ? guest.visitorId.slice(0, 10) : "—"}
            </span>
          </p>
        </div>
      </header>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="Visits" value={loyalty.lifetimeVisits} />
        <Stat label="Orders" value={orderCount} />
        <Stat label="Saved" value={favorites.length} />
      </div>

      <section className={STORE_CARD + " space-y-3 p-4"}>
        <div>
          <h2 className="text-[13px] font-extrabold tracking-tight text-[var(--store-ink)]">
            Your details
          </h2>
          <p className="text-[11px] text-[var(--store-muted)]">
            Optional — no registration needed to order.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-[12px] font-bold text-[var(--store-ink)]">
            Name
            <input
              value={guest.name}
              onChange={(e) => setGuestContact({ name: e.target.value })}
              placeholder="Guest"
              className="mt-1 block h-11 w-full rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] px-3.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019] sm:text-sm"
            />
          </label>
          <label className="block text-[12px] font-bold text-[var(--store-ink)]">
            Phone
            <input
              value={guest.phone}
              onChange={(e) => setGuestContact({ phone: e.target.value })}
              placeholder="+880 17…"
              inputMode="tel"
              className="mt-1 block h-11 w-full rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] px-3.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019] sm:text-sm"
            />
          </label>
        </div>
      </section>

      <nav className="space-y-1.5" aria-label="Account">
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              STORE_CARD,
              "flex items-center gap-3 p-3.5 transition-colors hover:border-[#fc8019]/40"
            )}
          >
            <link.icon className="size-4 shrink-0 text-[#e06d0c]" aria-hidden />
            <span className="flex-1 text-[13px] font-bold text-[var(--store-ink)]">
              {link.label}
            </span>
            <ChevronRight
              className="size-4 text-[var(--store-muted)]"
              aria-hidden
            />
          </Link>
        ))}
      </nav>

      <section className={STORE_CARD + " space-y-3 p-4"}>
        <h2 className="text-[13px] font-extrabold tracking-tight text-[var(--store-ink)]">
          Language
        </h2>
        <div className="flex gap-2">
          {(Object.keys(LOCALE_LABELS) as Locale[]).map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={locale === code}
              onClick={() => setLocale(code)}
              className={cn(
                "h-10 flex-1 rounded-xl border text-[12px] font-bold transition-colors",
                locale === code
                  ? "border-[#fc8019] bg-[#fff1e6] text-[#c2410c]"
                  : "border-[var(--store-divider)] bg-card text-[var(--store-muted)]"
              )}
            >
              {LOCALE_LABELS[code]}
            </button>
          ))}
        </div>
        <p className="text-[10px] text-[var(--store-muted)]">
          Demo: navigation and common actions switch language; menu content
          stays English for now.
        </p>
      </section>

      <section className={STORE_CARD + " space-y-2 p-4"}>
        <button
          type="button"
          onClick={() => setSignInOpen(true)}
          className="flex w-full items-center gap-3 text-left"
        >
          <LogIn className="size-4 shrink-0 text-[#e06d0c]" aria-hidden />
          <span className="flex-1 text-[13px] font-bold text-[var(--store-ink)]">
            Sign in with phone
          </span>
          <span className="text-[10px] font-semibold text-[var(--store-muted)] uppercase">
            Coming soon
          </span>
        </button>
        <div className="border-t border-dashed border-[var(--store-divider)] pt-2">
          <button
            type="button"
            onClick={() => setResetOpen(true)}
            className="flex w-full items-center gap-3 text-left"
          >
            <RotateCcw className="size-4 shrink-0 text-[#e06d0c]" aria-hidden />
            <span className="flex-1 text-[13px] font-bold text-[var(--store-ink)]">
              Reset demo data
            </span>
          </button>
        </div>
        <p className="flex items-center gap-1.5 text-[10px] text-[var(--store-muted)]">
          <BellRing className="size-3" aria-hidden />
          Order updates are shown in the notifications sheet.
        </p>
      </section>

      <Dialog open={signInOpen} onOpenChange={setSignInOpen}>
        <DialogContent className="store-scope w-[min(92vw,26rem)] rounded-3xl">
          <DialogHeader>
            <DialogTitle>Sign in with phone</DialogTitle>
            <DialogDescription>
              Phone + OTP sign-in arrives with the accounts release. For now
              your orders and loyalty stay linked to this device anonymously.
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="store-scope w-[min(92vw,26rem)] rounded-3xl">
          <DialogHeader>
            <DialogTitle>Reset demo data?</DialogTitle>
            <DialogDescription>
              Clears cart, favourites, orders, addresses and loyalty progress
              stored in this browser, then reloads.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="h-11 flex-1 rounded-xl"
              onClick={() => setResetOpen(false)}
            >
              Keep data
            </Button>
            <Button
              variant="destructive"
              className="h-11 flex-1 rounded-xl"
              onClick={resetDemoData}
            >
              Reset
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className={STORE_CARD + " p-3 text-center"}>
      <div className="text-[20px] leading-none font-extrabold text-[var(--store-ink)] tabular-nums">
        {value}
      </div>
      <div className="mt-1 text-[10px] font-semibold tracking-wide text-[var(--store-muted)] uppercase">
        {label}
      </div>
    </div>
  )
}
