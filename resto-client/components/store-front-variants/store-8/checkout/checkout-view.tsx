"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Bike, Check, ShoppingBag, UtensilsCrossed } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import type { FulfilmentMode, PaymentMethod } from "@/lib/mock-data/storefront"
import { format } from "date-fns"
import { formatMoney } from "@/lib/storefront/format"
import { reserveVisit } from "@/lib/storefront/loyalty"
import {
  cartSubtotal,
  checkPromo,
  computeTotals,
} from "@/lib/storefront/pricing"
import {
  clearCart,
  redeemLoyaltyReward,
  setCartNote,
  setCheckoutDraft,
  setGuestContact,
  setTableLabel,
  useAddresses,
  useCart,
  useCheckoutDraft,
  useGuest,
  useTableContext,
} from "@/lib/storefront/state"
import { useNow } from "@/lib/storefront/use-now"
import { usePlaceStorefrontOrder } from "@/components/storefront/queries/orders"
import {
  STOREFRONT_PRICING,
  useStorefrontOffers,
  useStorefrontRestaurant,
} from "@/components/storefront/queries/storefront"
import { cn } from "@/lib/utils"

import { CartTotals } from "../cart/totals"
import { AddressSheet } from "./address-sheet"

const MODES: Array<{
  id: FulfilmentMode
  label: string
  icon: React.ReactNode
}> = [
  {
    id: "dine_in",
    label: "Dine In",
    icon: <UtensilsCrossed className="size-5" />,
  },
  { id: "pickup", label: "Pickup", icon: <ShoppingBag className="size-5" /> },
  { id: "delivery", label: "Delivery", icon: <Bike className="size-5" /> },
]

const PAYMENTS: Array<{ id: PaymentMethod; label: string; hint: string }> = [
  { id: "cash", label: "Cash", hint: "Pay on handover" },
  { id: "card", label: "Card", hint: "Card machine at handover" },
  { id: "online", label: "Online", hint: "Pay now (demo)" },
]

const SCHEDULES = [
  { id: "now", label: "Now" },
  { id: "30", label: "In 30 min" },
  { id: "60", label: "In 1 hour" },
] as const

type ScheduleChoice = (typeof SCHEDULES)[number]["id"]

/**
 * Checkout (spec §26) — progressive sections: order type, dynamic fields,
 * payment method, summary, place order.
 */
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
  const now = useNow(60_000)

  const [schedule, setSchedule] = React.useState<ScheduleChoice>("now")
  const [addressSheetOpen, setAddressSheetOpen] = React.useState(false)
  const [error, setError] = React.useState("")
  /** Table the guest typed; null = follow the draft / QR context. */
  const [typedTable, setTypedTable] = React.useState<string | null>(null)
  /** Guards the empty-cart branch while the post-order navigation runs. */
  const [placed, setPlaced] = React.useState(false)

  const effectiveAddressId = draft.addressId ?? addresses[0]?.id ?? null
  const appliedOffer = React.useMemo(
    () =>
      (offers.data ?? []).find((offer) => offer.code === cart.promoCode) ??
      null,
    [offers.data, cart.promoCode]
  )

  // Surface why a stored code isn't discounting (e.g. min order no longer
  // met after quantities changed) — totals already refuse it.
  const promoIssue = React.useMemo(() => {
    if (!cart.promoCode) return null
    const check = checkPromo(
      cart.promoCode,
      cartSubtotal(cart.lines),
      offers.data ?? []
    )
    return check.ok ? null : check.reason
  }, [cart.promoCode, cart.lines, offers.data])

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

  const rawTable = typedTable ?? draft.tableLabel ?? table.tableLabel ?? ""
  const normalizedTable = /^table/i.test(rawTable.trim())
    ? rawTable.trim()
    : rawTable.trim()
      ? `Table ${rawTable.trim()}`
      : ""

  if (!placed && cart.lines.length === 0) {
    return (
      <div className="space-y-3 py-16 text-center">
        <p className="text-[16px] font-semibold text-[var(--foreground)]">
          Nothing to check out
        </p>
        <p className="text-[13px] text-[var(--store8-text-secondary)]">
          Your cart is empty — add a dish first.
        </p>
        <Button
          asChild
          className="h-11 rounded-[12px] px-6 text-[14px] font-semibold"
        >
          <Link href="/store-8/menu">Browse Menu</Link>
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

    const address =
      addresses.find((entry) => entry.id === effectiveAddressId) ?? null
    const scheduledFor =
      draft.mode === "pickup" && schedule !== "now"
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
        note: cart.orderNote.trim() || null,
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
      setPlaced(true)
      clearCart()
      redeemLoyaltyReward((account) => reserveVisit(account, order.id))
      toast.success(`✓ Order ${order.publicReference} placed`)
      router.push(`/store-8/orders/${order.id}`)
    } catch (submitError) {
      setError((submitError as Error).message)
    }
  }

  return (
    <div className="space-y-5 pt-3 pb-32">
      <header>
        <h1 className="text-[22px] leading-7 font-bold text-[var(--foreground)]">
          Checkout
        </h1>
        <p className="mt-0.5 text-[13px] text-[var(--store8-text-secondary)]">
          No account needed — order as a guest.
        </p>
      </header>

      <Section title="Order Type">
        <div className="space-y-2">
          {MODES.map((mode) => {
            const hint =
              mode.id === "pickup"
                ? `Ready in about ${restaurant.pickup.etaLabel}`
                : mode.id === "delivery"
                  ? `About ${restaurant.delivery.etaLabel} · fee ৳${restaurant.delivery.feeMinor / 100}`
                  : "At your table"
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={draft.mode === mode.id}
                onClick={() => {
                  setCheckoutDraft({ mode: mode.id })
                  setError("")
                }}
                className={cn(
                  "flex w-full items-center gap-3.5 rounded-[14px] border p-3.5 text-left transition-colors",
                  draft.mode === mode.id
                    ? "border-[var(--brand)] bg-[var(--brand-soft)]"
                    : "border-[var(--border)] bg-card"
                )}
              >
                <span
                  className={cn(
                    "grid size-11 shrink-0 place-items-center rounded-full",
                    draft.mode === mode.id
                      ? "bg-[var(--brand)] text-[var(--primary-foreground)]"
                      : "bg-[var(--store8-surface)] text-[var(--foreground)]"
                  )}
                >
                  {mode.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-[var(--foreground)]">
                    {mode.label}
                  </span>
                  <span className="block text-[12px] text-[var(--store8-text-secondary)]">
                    {hint}
                  </span>
                </span>
                {draft.mode === mode.id && (
                  <Check
                    className="size-5 shrink-0 text-[var(--brand)]"
                    aria-hidden
                  />
                )}
              </button>
            )
          })}
        </div>

        {draft.mode === "dine_in" && (
          <label className="mt-3 block text-[13px] font-medium text-[var(--foreground)]">
            Table number
            <input
              value={rawTable}
              onChange={(event) => {
                setTypedTable(event.target.value)
                setCheckoutDraft({ tableLabel: event.target.value || null })
              }}
              inputMode="numeric"
              placeholder="e.g. 12"
              className="mt-1 block h-12 w-full rounded-[12px] bg-[var(--store8-surface)] px-3.5 text-base outline-none placeholder:text-[var(--store8-placeholder)] focus-visible:ring-2 focus-visible:ring-[var(--brand)] sm:text-[14px]"
            />
            <span className="mt-1 block text-[12px] text-[var(--store8-text-muted)]">
              {table.tableLabel
                ? `Linked from your QR scan — orders and calls go to ${table.tableLabel}.`
                : "Scan the table QR or type the number from your table card."}
            </span>
          </label>
        )}

        {draft.mode === "pickup" && (
          <div className="mt-3 space-y-2">
            <span className="text-[13px] font-semibold text-[var(--store8-text-secondary)]">
              Pickup time
            </span>
            <div className="flex gap-2">
              {SCHEDULES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={schedule === option.id}
                  onClick={() => setSchedule(option.id)}
                  className={cn(
                    "h-10 flex-1 rounded-[10px] border text-[13px] font-medium transition-colors",
                    schedule === option.id
                      ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                      : "border-[var(--border)] bg-card text-[var(--store8-text-secondary)]"
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {schedule !== "now" && (
              <p className="text-[12px] text-[var(--store8-text-muted)]">
                Scheduled for{" "}
                {format(new Date(now + Number(schedule) * 60_000), "h:mm a")}
              </p>
            )}
          </div>
        )}

        {draft.mode === "delivery" && (
          <div className="mt-3 space-y-2">
            {addresses.length === 0 ? (
              <p className="text-[12px] text-[var(--store8-text-muted)]">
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
                      "w-full rounded-[14px] border p-3.5 text-left transition-colors",
                      effectiveAddressId === address.id
                        ? "border-[var(--brand)] bg-[var(--brand-soft)]"
                        : "border-[var(--border)] bg-card"
                    )}
                  >
                    <span className="block text-[13px] font-bold tracking-wide text-[var(--foreground)] uppercase">
                      {address.label}
                    </span>
                    <span className="mt-0.5 block text-[13px] text-[var(--store8-text-secondary)]">
                      {address.line1}, {address.area}, {address.city}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setAddressSheetOpen(true)}
              className="text-[13px] font-semibold text-[var(--brand)]"
            >
              + Add a new address
            </button>
            <p className="text-[12px] text-[var(--store8-text-muted)]">
              Delivery fee ৳{restaurant.delivery.feeMinor / 100} · free over ৳
              {restaurant.delivery.freeOverMinor / 100}
            </p>
          </div>
        )}
      </Section>

      <Section title="Your Details">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-[13px] font-medium text-[var(--foreground)]">
            Name
            <input
              value={guest.name}
              onChange={(event) =>
                setGuestContact({ name: event.target.value })
              }
              placeholder="Guest"
              autoComplete="name"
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
              autoComplete="tel"
              className="mt-1 block h-12 w-full rounded-[12px] bg-[var(--store8-surface)] px-3.5 text-base outline-none placeholder:text-[var(--store8-placeholder)] focus-visible:ring-2 focus-visible:ring-[var(--brand)] sm:text-[14px]"
            />
          </label>
        </div>
        {draft.mode === "delivery" && (
          <label className="mt-3 block text-[13px] font-medium text-[var(--foreground)]">
            Delivery notes{" "}
            <span className="text-[var(--store8-text-muted)]">(optional)</span>
            <textarea
              value={cart.orderNote}
              onChange={(event) => setCartNote(event.target.value)}
              rows={2}
              maxLength={250}
              placeholder="Gate code, landmark, call on arrival…"
              className="mt-1 block w-full resize-none rounded-[12px] bg-[var(--store8-surface)] p-3.5 text-base outline-none placeholder:text-[var(--store8-placeholder)] focus-visible:ring-2 focus-visible:ring-[var(--brand)] sm:text-[14px]"
            />
          </label>
        )}
      </Section>

      <Section title="Payment Method">
        <div className="space-y-2">
          {PAYMENTS.map((payment) => (
            <button
              key={payment.id}
              type="button"
              aria-pressed={draft.paymentMethod === payment.id}
              onClick={() => setCheckoutDraft({ paymentMethod: payment.id })}
              className={cn(
                "flex w-full items-center justify-between gap-3 rounded-[14px] border p-3.5 text-left transition-colors",
                draft.paymentMethod === payment.id
                  ? "border-[var(--brand)] bg-[var(--brand-soft)]"
                  : "border-[var(--border)] bg-card"
              )}
            >
              <span className="text-[14px] font-semibold text-[var(--foreground)]">
                {payment.label}
              </span>
              <span className="text-[12px] text-[var(--store8-text-secondary)]">
                {payment.hint}
              </span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Order Summary">
        <ul className="space-y-1.5">
          {cart.lines.map((line) => (
            <li
              key={line.lineId}
              className="flex justify-between gap-3 text-[13px]"
            >
              <span className="min-w-0 truncate text-[var(--store8-text-secondary)]">
                {line.quantity} × {line.name}
              </span>
              <span className="shrink-0 font-medium text-[var(--foreground)] tabular-nums">
                {formatMoney(line.unitPrice * line.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-3 border-t border-dashed border-[var(--border)] pt-3">
          <CartTotals
            totals={totals}
            mode={draft.mode}
            promoCode={appliedOffer?.code}
          />
          {promoIssue && (
            <p className="mt-2 text-[12px] font-medium text-[var(--store8-warning)]">
              {promoIssue}
            </p>
          )}
        </div>
      </Section>

      {error && (
        <p
          role="alert"
          className="px-1 text-[13px] font-medium text-destructive"
        >
          {error}
        </p>
      )}

      <AddressSheet
        open={addressSheetOpen}
        onOpenChange={setAddressSheetOpen}
        onSaved={(saved) => setCheckoutDraft({ addressId: saved.id })}
      />

      <div className="fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 border-t border-[var(--store8-border-soft)] bg-card/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1280px] items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="min-w-0 flex-1">
            <div className="text-[12px] text-[var(--store8-text-muted)] tabular-nums">
              {formatMoney(totals.total)}
            </div>
            <div className="text-[13px] font-medium text-[var(--foreground)]">
              {draft.mode === "dine_in"
                ? "Dine In"
                : draft.mode === "pickup"
                  ? "Pickup"
                  : "Delivery"}
            </div>
          </div>
          <Button
            className="h-12 flex-1 rounded-[12px] text-[15px] font-semibold"
            disabled={place.isPending}
            onClick={submit}
          >
            {place.isPending ? "Placing…" : "Place Order"}
          </Button>
        </div>
      </div>
    </div>
  )
}

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-[16px] bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
      <h2 className="mb-3 text-[15px] leading-5 font-semibold text-[var(--foreground)]">
        {title}
      </h2>
      {children}
    </section>
  )
}
