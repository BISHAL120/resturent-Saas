"use client"

import * as React from "react"
import Link from "next/link"
import {
  ChevronRight,
  Gift,
  Heart,
  MapPin,
  ReceiptText,
  RotateCcw,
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
import {
  favoritesStore,
  guestStore,
  setGuestContact,
  useFavorites,
  useGuest,
  useLoyalty,
} from "@/lib/storefront/state"
import {
  LEGACY_STOREFRONT_PREFIX,
  STOREFRONT_STORAGE_PREFIX,
} from "@/lib/storefront/storage"
import { useStorefrontOrders } from "@/components/storefront/queries/orders"

const LINKS = [
  { href: "/store-8/orders", label: "My Orders", icon: ReceiptText },
  { href: "/store-8/favorites", label: "Favourites", icon: Heart },
  { href: "/store-8/addresses", label: "Delivery Addresses", icon: MapPin },
  { href: "/store-8/rewards", label: "Rewards", icon: Gift },
]

/** Guest profile — progressive identity, stats and links. */
export function ProfileView() {
  const guest = useGuest()
  const loyalty = useLoyalty()
  const favorites = useFavorites()
  const orders = useStorefrontOrders()
  const [resetOpen, setResetOpen] = React.useState(false)

  const orderCount = (orders.data ?? []).length
  const displayName = guest.name.trim() || "Guest"

  const initials =
    displayName
      .split(/\s+/)
      .map((word) => Array.from(word)[0] ?? "")
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "G"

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
    <div className="space-y-5 pt-3">
      <header className="flex items-center gap-3.5">
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-[var(--brand)] text-[18px] font-bold text-[var(--primary-foreground)]">
          {initials}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-[20px] leading-6 font-bold text-[var(--foreground)]">
            {displayName}
          </h1>
          <p className="text-[12px] text-[var(--store8-text-muted)]">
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

      <section className="space-y-3 rounded-[16px] bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
        <div>
          <h2 className="text-[15px] leading-5 font-semibold text-[var(--foreground)]">
            Your Details
          </h2>
          <p className="text-[12px] text-[var(--store8-text-secondary)]">
            Optional — no registration needed to order.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-[13px] font-medium text-[var(--foreground)]">
            Name
            <input
              value={guest.name}
              onChange={(event) =>
                setGuestContact({ name: event.target.value })
              }
              placeholder="Guest"
              className="mt-1 block h-12 w-full rounded-[12px] bg-[var(--store8-surface)] px-3.5 text-base outline-none placeholder:text-[var(--store8-placeholder)] focus-visible:ring-2 focus-visible:ring-[var(--brand)] sm:text-[14px]"
            />
          </label>
          <label className="block text-[13px] font-medium text-[var(--foreground)]">
            Phone
            <input
              value={guest.phone}
              onChange={(event) =>
                setGuestContact({ phone: event.target.value })
              }
              placeholder="+880 17…"
              inputMode="tel"
              className="mt-1 block h-12 w-full rounded-[12px] bg-[var(--store8-surface)] px-3.5 text-base outline-none placeholder:text-[var(--store8-placeholder)] focus-visible:ring-2 focus-visible:ring-[var(--brand)] sm:text-[14px]"
            />
          </label>
        </div>
      </section>

      <nav className="space-y-2" aria-label="Account">
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="flex items-center gap-3.5 rounded-[16px] bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition-colors hover:bg-[var(--store8-surface)]"
          >
            <link.icon
              className="size-5 shrink-0 text-[var(--brand)]"
              aria-hidden
            />
            <span className="flex-1 text-[14px] font-medium text-[var(--foreground)]">
              {link.label}
            </span>
            <ChevronRight
              className="size-4 text-[var(--store8-text-muted)]"
              aria-hidden
            />
          </Link>
        ))}
      </nav>

      <button
        type="button"
        onClick={() => setResetOpen(true)}
        className="flex w-full items-center gap-3.5 rounded-[16px] bg-card p-4 text-left shadow-[0_1px_3px_rgba(0,0,0,0.05)]"
      >
        <RotateCcw
          className="size-5 shrink-0 text-[var(--store8-text-muted)]"
          aria-hidden
        />
        <span className="text-[14px] font-medium text-[var(--store8-text-secondary)]">
          Reset demo data
        </span>
      </button>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="store8-scope w-[min(92vw,26rem)] rounded-[20px]">
          <DialogHeader>
            <DialogTitle>Reset demo data?</DialogTitle>
            <DialogDescription>
              Clears cart, favourites, orders, addresses and rewards stored in
              this browser, then reloads.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2.5">
            <Button
              variant="outline"
              className="h-11 flex-1 rounded-[12px] text-[14px] font-semibold"
              onClick={() => setResetOpen(false)}
            >
              Keep Data
            </Button>
            <Button
              variant="destructive"
              className="h-11 flex-1 rounded-[12px] text-[14px] font-semibold"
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
    <div className="rounded-[16px] bg-card p-3.5 text-center shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
      <div className="text-[20px] leading-6 font-bold text-[var(--foreground)] tabular-nums">
        {value}
      </div>
      <div className="mt-1 text-[11px] font-medium text-[var(--store8-text-muted)] uppercase">
        {label}
      </div>
    </div>
  )
}
