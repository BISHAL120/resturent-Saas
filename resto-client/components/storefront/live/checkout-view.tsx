"use client"

/**
 * Guest checkout — collects optional contact details, applies the offer and
 * places the order idempotently.
 */
import * as React from "react"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { extractErrorMessage } from "@/lib/api/client"
import { cartLines } from "@/lib/cart"
import {
  EMPTY_DELIVERY_ADDRESS,
  deliveryAddressPayload,
  isDeliveryAddressComplete,
  type DeliveryAddressInput,
} from "@/lib/delivery"
import { formatMoney } from "@/lib/format"
import { providerHint, providerOptionLabel } from "@/lib/payments"
import { currentTenantSlug, readTableBinding } from "@/lib/table-binding"

import { clearCart, useCart } from "./cart-store"
import {
  useGuestBranch,
  useGuestLoyalty,
  useGuestQuote,
  usePaymentOptions,
  usePlaceOrder,
  useStartOnlinePayment,
} from "./queries"
import { saveOrder, savePaymentAttempt } from "./storage"
import { useGuestVisitor } from "./visitor"

export function CheckoutView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryTable = searchParams.get("table") ?? undefined
  const [tableId, setTableId] = React.useState<string | undefined>(queryTable)
  const [tableLabel, setTableLabel] = React.useState<string | undefined>(undefined)
  const [qrToken, setQrToken] = React.useState<string | undefined>(undefined)
  const [fulfillment, setFulfillment] = React.useState<
    "dine_in" | "takeaway" | "delivery"
  >(queryTable ? "dine_in" : "takeaway")
  const [address, setAddress] = React.useState<DeliveryAddressInput>(
    EMPTY_DELIVERY_ADDRESS,
  )
  const [instructions, setInstructions] = React.useState("")

  // Dine-in inherits the bound table from a scanned QR. A token is only sent
  // when the binding matches the table that will be ordered for; manual
  // ?table= links keep working without one.
  React.useEffect(() => {
    const slug = currentTenantSlug()
    if (!slug) return
    const binding = readTableBinding(slug)
    if (!binding) return

    if (!queryTable) {
      setTableId(binding.tableId)
      setFulfillment("dine_in")
    }
    if (!queryTable || queryTable === binding.tableId) {
      setQrToken(binding.token ?? undefined)
      setTableLabel(binding.label ?? undefined)
    }
  }, [queryTable])

  const cart = useCart()
  const { visitorId } = useGuestVisitor()
  const branch = useGuestBranch()
  const deliveryEnabled = Boolean(branch.data?.deliveryEnabled)
  const items = cartLines(cart.items)
  const [redeemLoyalty, setRedeemLoyalty] = React.useState(false)
  const loyalty = useGuestLoyalty(visitorId)
  const applyLoyalty = redeemLoyalty && Boolean(loyalty.data?.canRedeem)
  const quote = useGuestQuote(
    items,
    cart.offerCode,
    applyLoyalty,
    items.length > 0,
    visitorId,
    fulfillment,
  )
  const place = usePlaceOrder()
  const paymentOptions = usePaymentOptions()
  const startPayment = useStartOnlinePayment()
  const [paymentMethod, setPaymentMethod] = React.useState<"counter" | "online">(
    "counter",
  )

  const [name, setName] = React.useState("")
  const [phone, setPhone] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [note, setNote] = React.useState("")
  const keyRef = React.useRef<string | null>(null)

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-3">
        <h1 className="text-xl font-semibold">Your cart is empty</h1>
        <p className="text-sm text-muted-foreground">
          Add something from the menu before checking out.
        </p>
        <Button className="rounded-xl" asChild>
          <Link href="/">Back to menu</Link>
        </Button>
      </div>
    )
  }

  const currency = quote.data?.currency ?? "USD"
  const onlineAvailable = Boolean(
    paymentOptions.data?.onlineEnabled && paymentOptions.data?.provider,
  )
  const payingOnline = onlineAvailable && paymentMethod === "online"
  const isTakeaway = fulfillment === "takeaway"
  const isDelivery = fulfillment === "delivery"
  const requiresContact = isTakeaway || isDelivery
  const missingTable = fulfillment === "dine_in" && !tableId
  const missingAddress = isDelivery && !isDeliveryAddressComplete(address)
  const missingContact =
    requiresContact && (name.trim() === "" || phone.trim() === "")
  const belowDeliveryMinimum =
    isDelivery && Boolean(quote.data) && !quote.data?.meetsDeliveryMinimum
  const deliveryMinimumMinor =
    quote.data?.deliveryMinOrderMinor ?? branch.data?.deliveryMinOrderMinor ?? 0

  function setAddressField(field: keyof DeliveryAddressInput, value: string) {
    setAddress((current) => ({ ...current, [field]: value }))
  }

  return (
    <div className="mx-auto max-w-xl px-4 pb-24 pt-6">
      <Link href="/cart" className="text-xs text-muted-foreground hover:underline">
        ← Back to cart
      </Link>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">Checkout</h1>

      <div
        className={
          "mt-4 grid gap-1 rounded-xl border border-border bg-muted/40 p-1 " +
          (deliveryEnabled ? "grid-cols-3" : "grid-cols-2")
        }
      >
        <Button
          type="button"
          variant={fulfillment === "dine_in" ? "default" : "ghost"}
          className="rounded-lg"
          onClick={() => setFulfillment("dine_in")}
        >
          Dine-in
        </Button>
        <Button
          type="button"
          variant={fulfillment === "takeaway" ? "default" : "ghost"}
          className="rounded-lg"
          onClick={() => setFulfillment("takeaway")}
        >
          Takeaway
        </Button>
        {deliveryEnabled && (
          <Button
            type="button"
            variant={fulfillment === "delivery" ? "default" : "ghost"}
            className="rounded-lg"
            onClick={() => setFulfillment("delivery")}
          >
            Delivery
          </Button>
        )}
      </div>

      {missingTable && (
        <p className="mt-3 rounded-xl bg-destructive/5 px-3 py-2 text-xs text-destructive">
          Dine-in needs a table. Scan the table QR code, or switch to takeaway.
        </p>
      )}

      <form
        className="mt-5 space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (missingTable || missingContact || missingAddress || belowDeliveryMinimum)
            return
          if (!keyRef.current) keyRef.current = crypto.randomUUID()
          place.mutate(
            {
              items,
              channel: fulfillment,
              idempotencyKey: keyRef.current,
              ...(fulfillment === "dine_in" && tableId ? { tableId } : {}),
              ...(fulfillment === "dine_in" && tableId && qrToken
                ? { qrToken }
                : {}),
              ...(isDelivery
                ? {
                    deliveryAddress: deliveryAddressPayload(address),
                    ...(instructions.trim()
                      ? { deliveryInstructions: instructions.trim() }
                      : {}),
                  }
                : {}),
              ...(cart.offerCode ? { offerCode: cart.offerCode } : {}),
              ...(applyLoyalty ? { redeemLoyalty: true } : {}),
              ...(visitorId ? { visitorId } : {}),
              ...(name.trim() ? { guestName: name.trim() } : {}),
              ...(phone.trim() ? { guestPhone: phone.trim() } : {}),
              ...(email.trim() ? { guestEmail: email.trim() } : {}),
              ...(note.trim() ? { note: note.trim() } : {}),
            },
            {
              onSuccess: (data) => {
                const reference = data.order.publicReference
                saveOrder({
                  reference,
                  token: data.trackingToken,
                  placedAt: data.order.placedAt,
                  totalMinor: data.order.totalMinor,
                  currency: data.order.currency,
                })
                clearCart()

                if (payingOnline) {
                  const customer = {
                    ...(name.trim() ? { name: name.trim() } : {}),
                    ...(email.trim() ? { email: email.trim() } : {}),
                    ...(phone.trim() ? { phone: phone.trim() } : {}),
                  }
                  startPayment.mutate(
                    {
                      reference,
                      token: data.trackingToken,
                      ...(Object.keys(customer).length ? { customer } : {}),
                    },
                    {
                      onSuccess: (attempt) => {
                        savePaymentAttempt({
                          reference,
                          attemptId: attempt.attemptId,
                          provider: attempt.provider,
                        })
                        if (!attempt.checkoutUrl) {
                          toast.error(
                            "The payment provider did not return a checkout link. You can retry from your order.",
                          )
                          router.push("/orders/" + reference)
                          return
                        }
                        window.location.assign(attempt.checkoutUrl)
                      },
                      onError: (error) => {
                        toast.error(extractErrorMessage(error))
                        router.push("/orders/" + reference)
                      },
                    },
                  )
                  return
                }

                router.push("/orders/" + reference)
              },
            },
          )
        }}
      >
        {isDelivery && (
          <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <div>
              <h2 className="text-sm font-semibold">Delivery address</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Where should we bring your order?
                {branch.data?.deliveryEtaMinutes
                  ? " Estimated " + branch.data.deliveryEtaMinutes + " minutes."
                  : ""}
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium" htmlFor="delivery-line1">
                Street address
              </label>
              <Input
                id="delivery-line1"
                value={address.line1}
                onChange={(event) => setAddressField("line1", event.target.value)}
                className="mt-1 rounded-xl"
                autoComplete="address-line1"
              />
            </div>
            <div>
              <label className="block text-xs font-medium" htmlFor="delivery-line2">
                Apartment, floor or suite (optional)
              </label>
              <Input
                id="delivery-line2"
                value={address.line2}
                onChange={(event) => setAddressField("line2", event.target.value)}
                className="mt-1 rounded-xl"
                autoComplete="address-line2"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium" htmlFor="delivery-area">
                  Area
                </label>
                <Input
                  id="delivery-area"
                  value={address.area}
                  onChange={(event) => setAddressField("area", event.target.value)}
                  className="mt-1 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium" htmlFor="delivery-city">
                  City
                </label>
                <Input
                  id="delivery-city"
                  value={address.city}
                  onChange={(event) => setAddressField("city", event.target.value)}
                  className="mt-1 rounded-xl"
                  autoComplete="address-level2"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium" htmlFor="delivery-postcode">
                  Postcode (optional)
                </label>
                <Input
                  id="delivery-postcode"
                  value={address.postcode}
                  onChange={(event) => setAddressField("postcode", event.target.value)}
                  className="mt-1 rounded-xl"
                  autoComplete="postal-code"
                />
              </div>
              <div>
                <label className="block text-xs font-medium" htmlFor="delivery-landmark">
                  Landmark (optional)
                </label>
                <Input
                  id="delivery-landmark"
                  value={address.landmark}
                  onChange={(event) => setAddressField("landmark", event.target.value)}
                  className="mt-1 rounded-xl"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium" htmlFor="delivery-instructions">
                Delivery instructions (optional)
              </label>
              <textarea
                id="delivery-instructions"
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
                rows={2}
                maxLength={500}
                className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
                placeholder="Gate code, call on arrival, leave at reception…"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {branch.data?.deliveryFeeMinor
                ? "Delivery fee " + formatMoney(branch.data.deliveryFeeMinor, currency) + "."
                : "Delivery is free."}
              {branch.data?.deliveryFreeAboveMinor != null
                ? " Free over " +
                  formatMoney(branch.data.deliveryFreeAboveMinor, currency) +
                  "."
                : ""}
            </p>
            {belowDeliveryMinimum && (
              <p className="text-xs text-destructive">
                Add {formatMoney(deliveryMinimumMinor, currency)} of food to
                order for delivery.
              </p>
            )}
          </div>
        )}

        <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <div>
            <label className="block text-xs font-medium" htmlFor="guest-name">
              {requiresContact ? "Name" : "Name (optional)"}
            </label>
            <Input
              id="guest-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="guest-phone">
              {requiresContact ? "Phone" : "Phone (optional)"}
            </label>
            <Input
              id="guest-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="mt-1 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="guest-email">
              Email (optional)
            </label>
            <Input
              id="guest-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="guest-note">
              Note for the kitchen (optional)
            </label>
            <textarea
              id="guest-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={2}
              className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {isDelivery
              ? "Delivery order. The courier uses your phone to reach you."
              : isTakeaway
                ? "Takeaway order. We use your name and phone to call your order."
                : tableId
                  ? tableLabel
                    ? "Dine-in order for table " + tableLabel + "."
                    : "Dine-in order for your table."
                  : "Dine-in order. A table is required."}
          </p>
          {missingContact && (
            <p className="text-xs text-destructive">
              {isDelivery
                ? "Add your name and phone for a delivery order."
                : "Add your name and phone for a takeaway order."}
            </p>
          )}
        </div>

        {loyalty.data?.known && (
          <div className="rounded-2xl border border-border bg-card p-4">
            {loyalty.data.canRedeem ? (
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={redeemLoyalty}
                  onChange={(event) => setRedeemLoyalty(event.target.checked)}
                />
                <span>
                  <span className="font-medium">
                    Redeem your reward ({loyalty.data.rewardPercent}% off)
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Uses {loyalty.data.target} of your {loyalty.data.stamps} stamps.
                  </span>
                </span>
              </label>
            ) : (
              <p className="text-xs text-muted-foreground">
                Loyalty · {loyalty.data.stamps}/{loyalty.data.target} stamps. Collect{" "}
                {loyalty.data.target} completed orders to earn a{" "}
                {loyalty.data.rewardPercent}% reward.
              </p>
            )}
          </div>
        )}

        <div className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm">
          {quote.data?.lines.map((line) => (
            <div key={line.menuItemId} className="flex justify-between">
              <span className="text-muted-foreground">
                {line.quantity}× {line.name}
              </span>
              <span className="tabular-nums">
                {formatMoney(line.lineTotalMinor, currency)}
              </span>
            </div>
          ))}
          {Math.max(
            0,
            (quote.data?.discountMinor ?? 0) -
              (quote.data?.loyaltyDiscountMinor ?? 0),
          ) > 0 && (
            <div className="flex justify-between text-emerald-600">
              <span>Discount ({quote.data?.offer?.code})</span>
              <span className="tabular-nums">
                −
                {formatMoney(
                  Math.max(
                    0,
                    (quote.data?.discountMinor ?? 0) -
                      (quote.data?.loyaltyDiscountMinor ?? 0),
                  ),
                  currency,
                )}
              </span>
            </div>
          )}
          {(quote.data?.loyaltyDiscountMinor ?? 0) > 0 && (
            <div className="flex justify-between text-emerald-600">
              <span>Loyalty reward</span>
              <span className="tabular-nums">
                −{formatMoney(quote.data?.loyaltyDiscountMinor ?? 0, currency)}
              </span>
            </div>
          )}
          {isDelivery && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Delivery fee</span>
              <span className="tabular-nums">
                {(quote.data?.deliveryFeeMinor ?? 0) > 0
                  ? formatMoney(quote.data?.deliveryFeeMinor ?? 0, currency)
                  : "Free"}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-border pt-2 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">
              {formatMoney(quote.data?.totalMinor ?? 0, currency)}
            </span>
          </div>
        </div>

        {onlineAvailable && (
          <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <h2 className="text-sm font-semibold">Payment</h2>
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input
                type="radio"
                name="payment-method"
                className="mt-0.5"
                checked={paymentMethod === "counter"}
                onChange={() => setPaymentMethod("counter")}
              />
              <span>
                <span className="font-medium">Pay at counter</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Cash or card when you receive your order.
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input
                type="radio"
                name="payment-method"
                className="mt-0.5"
                checked={paymentMethod === "online"}
                onChange={() => setPaymentMethod("online")}
              />
              <span>
                <span className="font-medium">
                  {providerOptionLabel(paymentOptions.data?.provider)}
                </span>
                {providerHint(paymentOptions.data?.provider) && (
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {providerHint(paymentOptions.data?.provider)}
                  </span>
                )}
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  You will be redirected to the secure payment page.
                </span>
              </span>
            </label>
          </div>
        )}

        {place.isError && (
          <p className="text-sm text-destructive">
            {place.error instanceof Error ? place.error.message : "Could not place the order."}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          className="w-full rounded-xl"
          disabled={
            place.isPending ||
            startPayment.isPending ||
            missingTable ||
            missingContact ||
            missingAddress ||
            belowDeliveryMinimum
          }
        >
          {place.isPending
            ? "Placing order…"
            : startPayment.isPending
              ? "Opening payment…"
              : payingOnline
                ? "Place order & pay"
                : "Place order"}
        </Button>
      </form>
    </div>
  )
}