"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { Bike, CalendarClock, ShoppingBag, UtensilsCrossed } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import type { FulfilmentMode, PaymentMethod } from "@/lib/mock-data/storefront"
import { cn } from "@/lib/utils"

import { STORE_CARD } from "../common/ui"
import { formatMoney } from "@/lib/storefront/format"
import { reserveVisit } from "@/lib/storefront/loyalty"
import { computeTotals } from "@/lib/storefront/pricing"
import {
  clearCart,
  redeemLoyaltyReward,
  setCheckoutDraft,
  setGuestContact,
  setTableLabel,
  useAddresses,
  useCart,
  useCheckoutDraft,
  useGuest,
  useTableContext,
} from "@/lib/storefront/state"
import { usePlaceStorefrontOrder } from "@/components/storefront/queries/orders"
import { useNow } from "@/lib/storefront/use-now"
import {
  STOREFRONT_PRICING,
  useStorefrontOffers,
  useStorefrontRestaurant,
} from "@/components/storefront/queries/storefront"
import { AddressSheet } from "./address-sheet"
import { TotalsBreakdown } from "../cart/totals-breakdown"

const MODES: Array<{
  id: FulfilmentMode
  label: string
  icon: React.ReactNode
}> = [
  {
    id: "dine_in",
    label: "Dine-in",
    icon: <UtensilsCrossed className="size-4" />,
  },
  { id: "pickup", label: "Pickup", icon: <ShoppingBag className="size-4" /> },
  { id: "delivery", label: "Delivery", icon: <Bike className="size-4" /> },
]

const PAYMENTS: Array<{
  id: PaymentMethod
  label: string
  hint: string
}> = [
  { id: "cash", label: "Cash", hint: "Pay on handover" },
  { id: "card", label: "Card", hint: "Card machine at handover" },
  { id: "online", label: "Online", hint: "Mock payment (demo)" },
]

const SCHEDULES = [
  { id: "now", label: "Now" },
  { id: "30", label: "In 30 min" },
  { id: "60", label: "In 1 hour" },
] as const

type ScheduleChoice = (typeof SCHEDULES)[number]["id"]

/** Checkout — fulfilment mode, address, schedule, payment and summary. */
export function CheckoutView() {
  const router = useRouter()
  const restaurant = useStorefrontRestaurant()
  const cart = useCart()
  const guest = useGuest()
  const table = useTableContext()
  const draft = useCheckoutDraft()
  const addresses = useAddresses()
  const offers = useStorefrontOffers()
  const place = usePlaceStorefrontOrder()

  const [error, setError] = React.useState("")
  const [addressSheetOpen, setAddressSheetOpen] = React.useState(false)
  const [schedule, setSchedule] = React.useState<ScheduleChoice>("now")
  const now = useNow(60_000)

  const effectiveAddressId = draft.addressId ?? addresses[0]?.id ?? null
  const appliedOffer = React.useMemo(
    () =>
      (offers.data ?? []).find((offer) => offer.code === cart.promoCode) ??
      null,
    [offers.data, cart.promoCode]
  )

  const totals = React.useMemo(
    () =>
      computeTotals({
        lines: cart.lines,
        mode: draft.mode,
        offer: appliedOffer,
        config: STOREFRONT_PRICING,
      }),
    [cart.lines, draft.mode, appliedOffer]
  )

  const rawTable = draft.tableLabel ?? table.tableLabel ?? ""
  const normalizedTable = /^table/i.test(rawTable.trim())
    ? rawTable.trim()
    : rawTable.trim()
      ? `Table ${rawTable.trim()}`
      : ""

  if (cart.lines.length === 0) {
    return (
      <div className="space-y-4 py-16 text-center">
        <h1 className="text-[18px] font-extrabold tracking-tight text-[var(--store-ink)]">
          Nothing to check out
        </h1>
        <p className="text-[12px] text-[var(--store-muted)]">
          Your cart is empty — add a dish first.
        </p>
        <Button asChild className="h-11 rounded-xl px-6">
          <Link href="/store-7/menu">Browse menu</Link>
        </Button>
      </div>
    )
  }

  async function submit() {
    setError("")
    if (draft.mode === "dine_in" && !normalizedTable) {
      setError("Enter your table number for dine-in.")
      return
    }
    if (draft.mode === "delivery" && !effectiveAddressId) {
      setError("Add a delivery address first.")
      return
    }

    const address = addresses.find((a) => a.id === effectiveAddressId) ?? null
    const scheduledFor =
      draft.mode !== "dine_in" && schedule !== "now"
        ? new Date(Date.now() + Number(schedule) * 60_000).toISOString()
        : null

    try {
      const order = await place.mutateAsync({
        lines: cart.lines,
        mode: draft.mode,
        tableLabel: draft.mode === "dine_in" ? normalizedTable : null,
        address:
          draft.mode === "delivery" && address
            ? `${address.line1}, ${address.area}, ${address.city}`
            : null,
        customer:
          guest.name.trim() || guest.phone.trim()
            ? {
                name: guest.name.trim() || undefined,
                phone: guest.phone.trim() || undefined,
              }
            : undefined,
        paymentMethod: draft.paymentMethod,
        promoCode: appliedOffer?.code ?? null,
        offer: appliedOffer,
        scheduledFor,
      })

      if (draft.mode === "dine_in" && normalizedTable) {
        setTableLabel(normalizedTable)
      }
      clearCart()
      redeemLoyaltyReward((account) => reserveVisit(account, order.id))
      toast.success(`Order ${order.publicReference} placed`)
      router.push(`/store-7/orders/${order.id}`)
    } catch (submitError) {
      setError((submitError as Error).message)
    }
  }

  return (
    <div className="space-y-4 pb-32">
      <header>
        <h1 className="text-[24px] font-extrabold tracking-tight text-[var(--store-ink)]">
          Checkout
        </h1>
        <p className="mt-0.5 text-[12px] text-[var(--store-muted)]">
          No account needed — order as a guest.
        </p>
      </header>

      <section className={STORE_CARD + " p-4"}>
        <h2 className="text-[13px] font-extrabold tracking-tight text-[var(--store-ink)]">
          How would you like it?
        </h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              aria-pressed={draft.mode === mode.id}
              onClick={() => {
                setCheckoutDraft({
                  mode: mode.id,
                  ...(mode.id === "dine_in" && table.tableLabel
                    ? { tableLabel: table.tableLabel }
                    : {}),
                })
                setError("")
              }}
              className={cn(
                "flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border p-2 text-[12px] font-bold transition-colors",
                draft.mode === mode.id
                  ? "border-[#fc8019] bg-[#fff1e6] text-[#c2410c]"
                  : "border-[var(--store-divider)] bg-card text-[var(--store-muted)]"
              )}
            >
              {mode.icon}
              {mode.label}
            </button>
          ))}
        </div>

        {draft.mode === "dine_in" && (
          <div className="mt-3 space-y-2">
            <label className="block text-[12px] font-bold text-[var(--store-ink)]">
              Table number
              <input
                value={rawTable}
                onChange={(e) =>
                  setCheckoutDraft({ tableLabel: e.target.value || null })
                }
                inputMode="numeric"
                placeholder="e.g. 12"
                className="mt-1 block h-12 w-full rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] px-3.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019] sm:text-sm"
              />
            </label>
            <p className="text-[11px] text-[var(--store-muted)]">
              {table.tableLabel
                ? `Linked from your QR scan — orders and calls go to ${table.tableLabel}.`
                : "Scan the table QR or type the number from your table card."}
            </p>
          </div>
        )}

        {draft.mode === "pickup" && (
          <p className="mt-3 text-[11px] text-[var(--store-muted)]">
            Ready for pickup in about {restaurant.pickup.etaLabel}.
          </p>
        )}

        {draft.mode === "delivery" && (
          <div className="mt-3 space-y-2">
            {addresses.length === 0 ? (
              <p className="text-[11px] text-[var(--store-muted)]">
                No saved addresses yet.
              </p>
            ) : (
              <div className="space-y-2">
                {addresses.map((address) => (
                  <button
                    key={address.id}
                    type="button"
                    aria-pressed={effectiveAddressId === address.id}
                    onClick={() => setCheckoutDraft({ addressId: address.id })}
                    className={cn(
                      "w-full rounded-xl border p-3 text-left transition-colors",
                      effectiveAddressId === address.id
                        ? "border-[#fc8019] bg-[#fff1e6]/50"
                        : "border-[var(--store-divider)] bg-card"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] font-extrabold tracking-wide text-[var(--store-ink)] uppercase">
                        {address.label}
                      </span>
                      {effectiveAddressId === address.id && (
                        <span className="text-[10px] font-bold text-[#c2410c]">
                          Selected
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[var(--store-muted)]">
                      {address.line1}, {address.area}, {address.city}
                    </div>
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setAddressSheetOpen(true)}
              className="text-[12px] font-bold text-[#fc8019]"
            >
              + Add a new address
            </button>
            <p className="text-[11px] text-[var(--store-muted)]">
              Fee {formatMoney(restaurant.delivery.feeMinor)} · free over{" "}
              {formatMoney(restaurant.delivery.freeOverMinor)} ·{" "}
              {restaurant.delivery.etaLabel}
            </p>
          </div>
        )}
      </section>

      {draft.mode !== "dine_in" && (
        <section className={STORE_CARD + " p-4"}>
          <h2 className="flex items-center gap-2 text-[13px] font-extrabold tracking-tight text-[var(--store-ink)]">
            <CalendarClock className="size-4 text-[#fc8019]" aria-hidden />
            When?
          </h2>
          <div className="mt-3 flex gap-2">
            {SCHEDULES.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={schedule === option.id}
                onClick={() => setSchedule(option.id)}
                className={cn(
                  "h-10 flex-1 rounded-xl border text-[12px] font-bold transition-colors",
                  schedule === option.id
                    ? "border-[#fc8019] bg-[#fff1e6] text-[#c2410c]"
                    : "border-[var(--store-divider)] bg-card text-[var(--store-muted)]"
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          {schedule !== "now" && (
            <p className="mt-2 text-[11px] text-[var(--store-muted)]">
              Scheduled for{" "}
              {format(new Date(now + Number(schedule) * 60_000), "h:mm a")} —
              the kitchen starts it then.
            </p>
          )}
        </section>
      )}

      <section className={STORE_CARD + " space-y-3 p-4"}>
        <h2 className="text-[13px] font-extrabold tracking-tight text-[var(--store-ink)]">
          Your details{" "}
          <span className="text-[11px] font-semibold text-[var(--store-muted)]">
            (optional)
          </span>
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-[12px] font-bold text-[var(--store-ink)]">
            Name
            <input
              value={guest.name}
              onChange={(e) => setGuestContact({ name: e.target.value })}
              placeholder="Guest"
              autoComplete="name"
              className="mt-1 block h-12 w-full rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] px-3.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019] sm:text-sm"
            />
          </label>
          <label className="block text-[12px] font-bold text-[var(--store-ink)]">
            Phone
            <input
              value={guest.phone}
              onChange={(e) => setGuestContact({ phone: e.target.value })}
              placeholder="+880 17…"
              inputMode="tel"
              autoComplete="tel"
              className="mt-1 block h-12 w-full rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] px-3.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019] sm:text-sm"
            />
          </label>
        </div>
        <p className="text-[11px] text-[var(--store-muted)]">
          Used only for order updates and your loyalty card.
        </p>
      </section>

      <section className={STORE_CARD + " p-4"}>
        <h2 className="text-[13px] font-extrabold tracking-tight text-[var(--store-ink)]">
          Payment method
        </h2>
        <div className="mt-3 space-y-2">
          {PAYMENTS.map((payment) => (
            <button
              key={payment.id}
              type="button"
              aria-pressed={draft.paymentMethod === payment.id}
              onClick={() => setCheckoutDraft({ paymentMethod: payment.id })}
              className={cn(
                "flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors",
                draft.paymentMethod === payment.id
                  ? "border-[#fc8019] bg-[#fff1e6]/50"
                  : "border-[var(--store-divider)] bg-card"
              )}
            >
              <span className="text-[13px] font-bold text-[var(--store-ink)]">
                {payment.label}
              </span>
              <span className="text-[11px] text-[var(--store-muted)]">
                {payment.hint}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className={STORE_CARD + " space-y-3 p-4"}>
        <h2 className="text-[13px] font-extrabold tracking-tight text-[var(--store-ink)]">
          Order summary
        </h2>
        <ul className="space-y-1.5">
          {cart.lines.map((line) => (
            <li
              key={line.lineId}
              className="flex justify-between gap-3 text-[12px]"
            >
              <span className="min-w-0 truncate text-[var(--store-muted)]">
                {line.quantity} × {line.name}
              </span>
              <span className="shrink-0 font-semibold text-[var(--store-ink)] tabular-nums">
                {formatMoney(line.unitPrice * line.quantity)}
              </span>
            </li>
          ))}
        </ul>
        {cart.orderNote && (
          <p className="rounded-xl bg-[var(--store-surface)] p-2.5 text-[11px] text-[var(--store-muted)]">
            Note: {cart.orderNote}
          </p>
        )}
        <div className="border-t border-dashed border-[var(--store-divider)] pt-3">
          <TotalsBreakdown
            totals={totals}
            mode={draft.mode}
            offer={appliedOffer}
          />
        </div>
      </section>

      {error && (
        <p
          role="alert"
          className="px-1 text-[12px] font-semibold text-destructive"
        >
          {error}
        </p>
      )}

      <AddressSheet
        open={addressSheetOpen}
        onOpenChange={setAddressSheetOpen}
        onSaved={(saved) => setCheckoutDraft({ addressId: saved.id })}
      />

      <div className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 border-t border-[var(--store-divider)] bg-card/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-[var(--store-muted)]">
              Paying ·{" "}
              {PAYMENTS.find((p) => p.id === draft.paymentMethod)?.label}
            </div>
            <div className="text-[17px] leading-tight font-extrabold text-[var(--store-ink)] tabular-nums">
              {formatMoney(totals.total)}
            </div>
          </div>
          <Button
            className="h-12 flex-1 rounded-xl text-[13px] font-extrabold tracking-[0.06em] uppercase"
            disabled={place.isPending}
            onClick={submit}
          >
            {place.isPending ? "Placing…" : "Place order"}
          </Button>
        </div>
      </div>
    </div>
  )
}
