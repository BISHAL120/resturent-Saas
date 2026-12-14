"use client"

/**
 * Guest profile: identity, contact details, loyalty progress and server-side
 * order history with one-tap reorder.
 */
import * as React from "react"

import Link from "next/link"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { EmptyState } from "@/components/dashboard/empty-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { extractErrorMessage } from "@/lib/api/client"
import { formatMoney } from "@/lib/format"
import { addReorderToCart } from "@/lib/reorder"

import { setCartItems, useCart } from "./cart-store"
import {
  guestKeys,
  useAttachContact,
  useGuestContact,
  useGuestHistory,
  useGuestLoyalty,
  useGuestProfile,
} from "./queries"
import { clearSavedOrders, savedOrders } from "./storage"
import { useGuestVisitor } from "./visitor"

export function GuestProfileView() {
  const queryClient = useQueryClient()
  const { visitorId, reset } = useGuestVisitor()
  const profile = useGuestProfile(visitorId)
  const loyalty = useGuestLoyalty(visitorId)
  const history = useGuestHistory(visitorId)
  const cart = useCart()

  const [token, setToken] = React.useState<string | null>(null)
  const [resetOpen, setResetOpen] = React.useState(false)
  const [name, setName] = React.useState("")
  const [phone, setPhone] = React.useState("")
  const [email, setEmail] = React.useState("")

  React.useEffect(() => {
    setToken(savedOrders()[0]?.token ?? null)
  }, [])

  const contact = useGuestContact(visitorId, token)
  const attach = useAttachContact()

  React.useEffect(() => {
    if (!contact.data?.unlocked) return
    setName(contact.data.name ?? "")
    setPhone(contact.data.phone ?? "")
    setEmail(contact.data.email ?? "")
  }, [contact.data])

  const stamps = loyalty.data?.stamps ?? 0
  const target = loyalty.data?.target ?? 5
  const progress = Math.min(100, Math.round((stamps / target) * 100))
  const orders = history.data?.pages.flatMap((page) => page.items) ?? []
  const totalOrders = history.data?.pages[0]?.totalOrders ?? 0

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-6">
      <div className="flex items-center justify-between gap-2">
        <Link href="/" className="text-xs text-muted-foreground hover:underline">
          ← Back to menu
        </Link>
        <div className="flex gap-2">
          <Button variant="outline" className="rounded-xl" asChild>
            <Link href="/cart">Cart</Link>
          </Button>
          <Button variant="ghost" className="rounded-xl text-xs" onClick={() => setResetOpen(true)}>
            Reset identity
          </Button>
        </div>
      </div>

      <h1 className="mt-1 text-2xl font-bold tracking-tight">Your profile</h1>
      <p className="text-sm text-muted-foreground">
        {profile.data?.displayName ?? "Guest"} · {profile.data?.visitCount ?? 0} completed
        visit{profile.data?.visitCount === 1 ? "" : "s"} · {totalOrders} order
        {totalOrders === 1 ? "" : "s"}
      </p>

      <section className="mt-5 rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Loyalty</h2>
          <span className="text-xs font-medium tabular-nums text-primary">
            {stamps}/{target}
          </span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width]"
            style={{ width: progress + "%" }}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {loyalty.data?.canRedeem
            ? `${loyalty.data.rewardsAvailable} reward ready · ${loyalty.data.rewardPercent}% off at checkout.`
            : `${Math.max(0, target - stamps)} more completed order${
                target - stamps === 1 ? "" : "s"
              } for a ${loyalty.data?.rewardPercent ?? 10}% reward.`}
        </p>
      </section>

      <section className="mt-4 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold">Contact details</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {contact.data?.unlocked
            ? "Saved from this device's identity. Only you can see these details."
            : "Optional. Add a name, phone or email so the restaurant recognises you next time."}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium" htmlFor="profile-name">
              Name
            </label>
            <Input
              id="profile-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="profile-phone">
              Phone
            </label>
            <Input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="mt-1 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="profile-email">
              Email
            </label>
            <Input
              id="profile-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1 rounded-xl"
            />
          </div>
        </div>
        {attach.isError && (
          <p className="mt-2 text-xs text-destructive">
            {extractErrorMessage(attach.error)}
          </p>
        )}
        <Button
          className="mt-3 rounded-xl"
          disabled={attach.isPending || !visitorId}
          onClick={() => {
            if (!visitorId) return
            attach.mutate(
              {
                visitorId,
                ...(name.trim() ? { name: name.trim() } : {}),
                ...(phone.trim() ? { phone: phone.trim() } : {}),
                ...(email.trim() ? { email: email.trim() } : {}),
              },
              {
                onSuccess: () => {
                  toast.success("Your details are saved.")
                  void queryClient.invalidateQueries({
                    queryKey: guestKeys.contact(visitorId, token),
                  })
                },
              },
            )
          }}
        >
          {attach.isPending ? "Saving…" : "Save details"}
        </Button>
      </section>

      <section className="mt-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Order history</h2>
          <span className="text-xs text-muted-foreground">{totalOrders} total</span>
        </div>

        {history.isPending ? (
          <div className="mt-3 h-24 animate-pulse rounded-2xl border border-border bg-muted/30" />
        ) : history.isError ? (
          <div className="mt-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            {extractErrorMessage(history.error)}
          </div>
        ) : orders.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="No orders yet"
              description="Orders placed with this device's identity appear here."
            />
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {orders.map((order) => (
              <li key={order.reference} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs text-muted-foreground">
                      {order.reference}
                    </p>
                    <p className="text-sm font-medium">
                      {formatMoney(order.totalMinor, order.currency)} ·{" "}
                      {order.itemCount} item{order.itemCount === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="capitalize">
                      {order.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {order.placedAt.slice(0, 10)}
                    </span>
                  </div>
                </div>

                <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                  {order.items.map((item, index) => (
                    <li key={item.menuItemId ?? item.name + index} className="flex justify-between gap-2">
                      <span>
                        {item.quantity}× {item.name}
                        {!item.available && (
                          <span className="ml-1 text-amber-600">(unavailable)</span>
                        )}
                      </span>
                      <span className="tabular-nums">
                        {formatMoney(item.lineTotalMinor, order.currency)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 flex justify-end gap-2">
                  <Button variant="ghost" size="sm" className="h-8 rounded-lg text-xs" asChild>
                    <Link href={"/orders/" + order.reference}>Track</Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-lg text-xs"
                    onClick={() => {
                      const { items, added, skipped } = addReorderToCart(
                        cart.items,
                        order.items,
                      )
                      if (added === 0) {
                        toast.error("None of those items are available right now.")
                        return
                      }
                      setCartItems(items)
                      toast.success(
                        "Added " +
                          added +
                          " item" +
                          (added === 1 ? "" : "s") +
                          " to your cart." +
                          (skipped.length
                            ? " " + skipped.length + " unavailable item" +
                              (skipped.length === 1 ? "" : "s") +
                              " skipped."
                            : ""),
                      )
                    }}
                  >
                    Reorder
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {history.hasNextPage && (
          <div className="mt-3 text-center">
            <Button
              variant="outline"
              className="rounded-xl"
              disabled={history.isFetchingNextPage}
              onClick={() => void history.fetchNextPage()}
            >
              {history.isFetchingNextPage ? "Loading…" : "Load more"}
            </Button>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset guest identity?"
        description="This clears the anonymous visitor ID and saved order links in this browser. Orders already placed stay with the restaurant."
        confirmLabel="Reset"
        destructive
        onConfirm={() => {
          reset()
          clearSavedOrders()
          setToken(null)
          setName("")
          setPhone("")
          setEmail("")
          setResetOpen(false)
          toast.success("Guest identity reset.")
        }}
      />
    </div>
  )
}
