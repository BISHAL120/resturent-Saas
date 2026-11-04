"use client"

/**
 * Waiter table workspace: seat guests, take orders, serve ready items, take
 * payment and clear the table.
 */
import * as React from "react"

import Link from "next/link"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { EmptyState } from "@/components/dashboard/empty-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import { cartQuantity, cartSubtotal, formatMoney, toOrderLines } from "./live-format"
import {
  useCapturePayment,
  useClearWaiterTable,
  useCreateOrder,
  useOrderPayments,
  useSeatTable,
  useServeItem,
  useSessionOrders,
  useWaiterMenu,
  useWaiterTable,
  type WaiterCategory,
  type WaiterMenuItem,
  type WaiterOrder,
} from "./queries/live"

export function TableLive({ tableId }: { tableId: string }) {
  const tableQuery = useWaiterTable(tableId)
  const clearTable = useClearWaiterTable(tableId)
  const [confirmClear, setConfirmClear] = React.useState(false)

  const table = tableQuery.data

  if (tableQuery.isError) {
    return (
      <div className="p-4 space-y-3">
        <p className="text-sm text-destructive">
          {tableQuery.error instanceof Error
            ? tableQuery.error.message
            : "Could not load this table."}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" className="rounded-xl" onClick={() => void tableQuery.refetch()}>
            Retry
          </Button>
          <Button variant="ghost" className="rounded-xl" asChild>
            <Link href="/waiter">Back to floor</Link>
          </Button>
        </div>
      </div>
    )
  }

  if (tableQuery.isPending || !table) {
    return (
      <div className="p-4">
        <div className="h-24 animate-pulse rounded-2xl border border-border bg-muted/30" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Link href="/waiter" className="hover:underline">
              Floor
            </Link>
            <span>/</span>
            <span>{table.label}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{table.label}</h1>
          <p className="text-sm text-muted-foreground">
            {table.zone} · {table.seats} seats · {table.status}
          </p>
        </div>
        {table.session && (
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={() => setConfirmClear(true)}
            disabled={clearTable.isPending}
          >
            Clear table
          </Button>
        )}
      </div>

      {table.session ? (
        <SessionWorkspace sessionId={table.session.id} />
      ) : (
        <SeatPanel tableId={tableId} status={table.status} />
      )}

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Clear this table?"
        description="Closes the open session. Settle any outstanding balance first — clearing does not take payment."
        confirmLabel="Clear table"
        loading={clearTable.isPending}
        onConfirm={() => {
          clearTable.mutate(undefined, { onSuccess: () => setConfirmClear(false) })
        }}
      />

      {clearTable.isError && (
        <p className="text-xs text-destructive">
          {clearTable.error instanceof Error ? clearTable.error.message : "Could not clear the table."}
        </p>
      )}
    </div>
  )
}

function SeatPanel({ tableId, status }: { tableId: string; status: string }) {
  const seat = useSeatTable(tableId)
  const [guestCount, setGuestCount] = React.useState(2)

  if (status !== "free") {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
        This table is marked <span className="font-medium">{status}</span> and cannot be seated.
      </div>
    )
  }

  return (
    <form
      className="rounded-2xl border border-border bg-card p-5 space-y-4 max-w-md"
      onSubmit={(event) => {
        event.preventDefault()
        seat.mutate(guestCount)
      }}
    >
      <div>
        <h2 className="text-sm font-semibold">Seat guests</h2>
        <p className="text-xs text-muted-foreground">
          Opens a session so the kitchen and payments can track this table.
        </p>
      </div>

      <label className="block text-xs font-medium" htmlFor="guestCount">
        Guests
      </label>
      <Input
        id="guestCount"
        type="number"
        min={1}
        max={50}
        value={guestCount}
        onChange={(event) => setGuestCount(Number(event.target.value))}
        className="w-28 rounded-xl"
      />

      <Button type="submit" className="rounded-xl" disabled={seat.isPending}>
        {seat.isPending ? "Seating…" : "Seat table"}
      </Button>

      {seat.isError && (
        <p className="text-xs text-destructive">
          {seat.error instanceof Error ? seat.error.message : "Could not seat the table."}
        </p>
      )}
    </form>
  )
}

function SessionWorkspace({ sessionId }: { sessionId: string }) {
  const ordersQuery = useSessionOrders(sessionId)

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Orders</h2>
        {ordersQuery.isPending ? (
          <div className="h-24 animate-pulse rounded-2xl border border-border bg-muted/30" />
        ) : (ordersQuery.data?.items.length ?? 0) === 0 ? (
          <EmptyState
            title="No orders yet"
            description="Pick items from the menu and send the first order."
          />
        ) : (
          ordersQuery.data?.items.map((order) => (
            <OrderCard key={order.id} order={order} sessionId={sessionId} />
          ))
        )}
      </section>

      <MenuPicker sessionId={sessionId} />
    </div>
  )
}

function MenuPicker({ sessionId }: { sessionId: string }) {
  const menuQuery = useWaiterMenu()
  const createOrder = useCreateOrder(sessionId)
  const [cart, setCart] = React.useState<Record<string, number>>({})
  const [categoryId, setCategoryId] = React.useState<string | null>(null)

  const categories = menuQuery.data ?? []
  const activeId = categoryId ?? categories[0]?.id ?? null
  const active = categories.find((category) => category.id === activeId) ?? null
  const allItems = categories.flatMap((category) => category.items)
  const quantity = cartQuantity(cart)
  const subtotal = cartSubtotal(cart, allItems)

  function add(item: WaiterMenuItem) {
    setCart((current) => ({
      ...current,
      [item.id]: Math.min(20, (current[item.id] ?? 0) + 1),
    }))
  }

  function remove(item: WaiterMenuItem) {
    setCart((current) => {
      const next = { ...current }
      const value = (next[item.id] ?? 0) - 1
      if (value <= 0) delete next[item.id]
      else next[item.id] = value
      return next
    })
  }

  if (menuQuery.isError) {
    return (
      <p className="text-xs text-destructive">
        {menuQuery.error instanceof Error ? menuQuery.error.message : "Could not load the menu."}
      </p>
    )
  }

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold">Menu</h2>

      <div className="flex flex-wrap gap-1.5">
        {categories.map((category) => (
          <Button
            key={category.id}
            size="sm"
            variant={category.id === activeId ? "default" : "outline"}
            className="h-8 rounded-lg text-xs"
            onClick={() => setCategoryId(category.id)}
          >
            {category.name}
          </Button>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-card divide-y divide-border">
        {menuQuery.isPending ? (
          <div className="h-24 animate-pulse rounded-2xl bg-muted/30" />
        ) : (active?.items.length ?? 0) === 0 ? (
          <p className="p-4 text-xs text-muted-foreground">No available items in this category.</p>
        ) : (
          active?.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatMoney(item.priceMinor)} · {item.station}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="size-7 rounded-lg p-0"
                  onClick={() => remove(item)}
                  disabled={!cart[item.id]}
                  aria-label={"Remove one " + item.name}
                >
                  −
                </Button>
                <span className="w-5 text-center text-sm tabular-nums">{cart[item.id] ?? 0}</span>
                <Button
                  size="sm"
                  className="size-7 rounded-lg p-0"
                  onClick={() => add(item)}
                  aria-label={"Add one " + item.name}
                >
                  +
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {quantity} item{quantity === 1 ? "" : "s"}
          </span>
          <span className="font-semibold">{formatMoney(subtotal)}</span>
        </div>
        <Button
          className="w-full rounded-xl"
          disabled={quantity === 0 || createOrder.isPending}
          onClick={() =>
            createOrder.mutate(toOrderLines(cart), {
              onSuccess: () => setCart({}),
            })
          }
        >
          {createOrder.isPending ? "Sending…" : "Send order to kitchen"}
        </Button>
        {createOrder.isError && (
          <p className="text-xs text-destructive">
            {createOrder.error instanceof Error ? createOrder.error.message : "Could not send the order."}
          </p>
        )}
      </div>
    </section>
  )
}

function OrderCard({ order, sessionId }: { order: WaiterOrder; sessionId: string }) {
  const serve = useServeItem(order.id, sessionId)
  const payments = useOrderPayments(order.id)
  const pay = useCapturePayment(order.id)
  const [method, setMethod] = React.useState<"cash" | "card" | "wallet">("card")

  const balance = payments.data?.balanceMinor ?? null
  const currency = payments.data?.currency ?? order.currency

  return (
    <article className="rounded-2xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-mono text-xs text-muted-foreground">{order.publicReference}</p>
          <p className="text-sm font-medium capitalize">{order.status}</p>
        </div>
        <Badge variant="outline" className="text-[10px] capitalize">
          {order.paymentStatus}
        </Badge>
      </div>

      <ul className="space-y-1.5">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-2 text-sm">
            <span className="min-w-0">
              <span className="tabular-nums">{item.quantity}×</span> {item.nameSnapshot}
              {item.notes && (
                <span className="block text-xs text-muted-foreground">{item.notes}</span>
              )}
            </span>
            {item.status === "ready" ? (
              <Button
                size="sm"
                className="h-7 rounded-lg text-xs"
                disabled={serve.isPending}
                onClick={() => serve.mutate(item.id)}
              >
                Serve
              </Button>
            ) : (
              <Badge variant="secondary" className="text-[10px] capitalize">
                {item.status}
              </Badge>
            )}
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
        <span className="text-muted-foreground">Total</span>
        <span className="font-semibold">{formatMoney(order.totalMinor, order.currency)}</span>
      </div>

      {payments.data && payments.data.balanceMinor > 0 && !["cancelled", "completed"].includes(order.status) ? (
        <div className="flex items-center gap-2">
          <select
            aria-label="Payment method"
            value={method}
            onChange={(event) => setMethod(event.target.value as "cash" | "card" | "wallet")}
            className="h-9 rounded-xl border border-border bg-card px-2 text-xs capitalize"
          >
            <option value="card">Card</option>
            <option value="cash">Cash</option>
            <option value="wallet">Wallet</option>
          </select>
          <Button
            className="flex-1 rounded-xl"
            disabled={pay.isPending || balance === null}
            onClick={() =>
              pay.mutate({ method, amountMinor: payments.data.balanceMinor })
            }
          >
            {pay.isPending
              ? "Taking payment…"
              : "Pay " + formatMoney(payments.data.balanceMinor, currency)}
          </Button>
        </div>
      ) : payments.data ? (
        <p className="text-xs text-muted-foreground">
          {formatMoney(payments.data.paidMinor, currency)} paid
          {payments.data.refundedMinor > 0
            ? " · " + formatMoney(payments.data.refundedMinor, currency) + " refunded"
            : ""}
        </p>
      ) : null}

      {pay.isError && (
        <p className="text-xs text-destructive">
          {pay.error instanceof Error ? pay.error.message : "Payment failed."}
        </p>
      )}
    </article>
  )
}