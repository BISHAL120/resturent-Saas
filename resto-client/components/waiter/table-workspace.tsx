"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, Plus, Users } from "lucide-react"
import { toast } from "sonner"

import { AgeTimer } from "@/components/dashboard/age-timer"
import { EmptyState } from "@/components/dashboard/empty-state"
import {
  OrderStatusPill,
  PaymentStatusPill,
} from "@/components/dashboard/status-pills"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { balanceFor } from "@/lib/mock-data/waiter"

import { BillPanel } from "./bill-panel"
import { formatMoneyExact } from "./format"
import { MenuPicker } from "./menu-picker"
import { OrderTicket } from "./order-ticket"
import { PaymentDialog } from "./payment-dialog"
import { PlaceOrderDialog, type PlaceOrderPayload } from "./place-order-dialog"
import { RequestRow } from "./request-row"
import { SeatDialog } from "./seat-dialog"
import { CTA_TEXT, InitialAvatar } from "./ui"
import { useCustomers } from "./queries/customers"
import { useTableWorkspace } from "./queries/floor"
import {
  useAddOrderItems,
  useClearTable,
  useMarkPaid,
  useMarkServed,
  useMarkDishReady,
  usePlaceOrder,
  useSeatTable,
  useSetOrderCustomer,
  useStartOrder,
  useUpdateTicketLine,
} from "./queries/ticket"

/**
 * Table workspace — the waiter's operating surface for one table:
 * seat → order → place (customer + party size) → serve → pay, plus that
 * table's guest calls.
 */
export function TableWorkspace({ tableId }: { tableId: string }) {
  const { table, session, order, requests, isLoading, error } =
    useTableWorkspace(tableId)
  const customers = useCustomers()

  const seat = useSeatTable()
  const start = useStartOrder()
  const addItems = useAddOrderItems()
  const updateLine = useUpdateTicketLine()
  const serve = useMarkServed()
  const markReady = useMarkDishReady()
  const pay = useMarkPaid()
  const clear = useClearTable()
  const place = usePlaceOrder()
  const setCustomer = useSetOrderCustomer()

  const [menuOpen, setMenuOpen] = React.useState(false)
  const [seatOpen, setSeatOpen] = React.useState(false)
  const [payOpen, setPayOpen] = React.useState(false)
  const [paymentKey, setPaymentKey] = React.useState(0)
  const [sheetOpen, setSheetOpen] = React.useState(false)
  const [sheetMode, setSheetMode] = React.useState<"place" | "edit">("place")
  const [sheetKey, setSheetKey] = React.useState(0)
  const [pendingItemId, setPendingItemId] = React.useState<string | null>(null)

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-4 w-16 animate-pulse rounded bg-muted" />
        <div className="h-8 w-40 animate-pulse rounded bg-muted" />
        <div className="h-64 animate-pulse rounded-2xl border border-[var(--waiter-divider)] bg-card" />
      </div>
    )
  }

  if (error) {
    return (
      <EmptyState
        title="Couldn't load this table"
        description={error.message}
      />
    )
  }

  if (!table) {
    return (
      <EmptyState
        title="Table not found"
        description="This table doesn't exist on the floor plan."
        action={
          <Button asChild variant="outline" className="rounded-xl">
            <Link href="/waiter">← Back to floor</Link>
          </Button>
        }
      />
    )
  }

  const items = order?.items ?? []
  const readyItems = items.filter((i) => i.status === "ready").length
  const paid = !!order && balanceFor(order) === 0
  const status = order?.status ?? null
  const isDraft = status === "draft"
  const closed =
    status !== null && ["completed", "cancelled", "rejected"].includes(status)
  const linkedCustomer = order?.customerId
    ? (customers.data?.find((c) => c.id === order.customerId) ?? null)
    : null
  const tableLabel = table.label

  function clearTable() {
    if (!order) return
    clear.mutate(
      { orderId: order.id, tableId },
      {
        onSuccess: () => toast.success(`${tableLabel} cleared`),
        onError: (e) => toast.error(e.message),
      }
    )
  }

  function openSheet(mode: "place" | "edit") {
    setSheetMode(mode)
    setSheetKey((k) => k + 1)
    setSheetOpen(true)
  }

  function openPayment() {
    setPaymentKey((k) => k + 1)
    setPayOpen(true)
  }

  let primary: {
    label: string
    onClick: () => void
    disabled: boolean
  } | null = null

  if (!session) {
    primary = {
      label: "Seat party",
      onClick: () => setSeatOpen(true),
      disabled: false,
    }
  } else if (!order) {
    primary = {
      label: start.isPending ? "Starting…" : "Start order",
      onClick: () =>
        start.mutate(
          { tableId, tableLabel: table.label },
          {
            onSuccess: () => toast.success("Order started"),
            onError: (e) => toast.error(e.message),
          }
        ),
      disabled: start.isPending,
    }
  } else if (readyItems > 0) {
    primary = {
      label: serve.isPending ? "Serving…" : `Serve ${readyItems} ready`,
      onClick: () =>
        serve.mutate(
          { orderId: order.id },
          {
            onSuccess: () => toast.success("Marked served"),
            onError: (e) => toast.error(e.message),
          }
        ),
      disabled: serve.isPending,
    }
  } else if (
    status === "submitted" ||
    status === "accepted" ||
    status === "preparing"
  ) {
    // The kitchen has it — no waiter action until dishes are ready.
    primary = null
  } else if (isDraft) {
    // Draft orders finish via the floating PLACE ORDER bar.
    primary = null
  } else if (closed) {
    // Admin closed the ticket (cancel / reject / complete) — free the table.
    primary = {
      label: clear.isPending ? "Clearing…" : "Clear table",
      onClick: clearTable,
      disabled: clear.isPending,
    }
  } else if (!paid) {
    primary = {
      label: "Take payment",
      onClick: openPayment,
      disabled: pay.isPending,
    }
  } else if (status === "served") {
    // Settled (possibly prepaid) — the last step is freeing the table.
    primary = {
      label: clear.isPending ? "Clearing…" : "Clear table",
      onClick: clearTable,
      disabled: clear.isPending,
    }
  }

  const secondary =
    order && !closed
      ? {
          label: "Add items",
          onClick: () => setMenuOpen(true),
          disabled: addItems.isPending,
        }
      : null

  const actions = (
    <>
      {secondary && (
        <Button
          variant="outline"
          size="lg"
          className="h-11 shrink-0 rounded-xl sm:h-10"
          disabled={secondary.disabled}
          onClick={secondary.onClick}
        >
          <Plus className="size-4" aria-hidden />
          Add items
        </Button>
      )}
      {primary ? (
        <Button
          size="lg"
          className={cn("h-11 flex-1 rounded-xl sm:h-10", CTA_TEXT)}
          disabled={primary.disabled}
          onClick={primary.onClick}
        >
          {primary.label}
        </Button>
      ) : (
        <div className="flex h-11 items-center px-1 text-[12px] text-[var(--waiter-muted)] sm:h-10">
          {order &&
          (status === "submitted" ||
            status === "accepted" ||
            status === "preparing")
            ? "In the kitchen"
            : "No action needed right now"}
        </div>
      )}
    </>
  )

  return (
    <div className="pb-32">
      <Link
        href="/waiter"
        className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#fc8019] hover:text-[#e06d0c]"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Floor
      </Link>

      <header className="mt-2 flex flex-wrap items-start justify-between gap-3 border-b border-[var(--waiter-divider)] pb-4">
        <div>
          <h2 className="text-[26px] font-extrabold tracking-tight text-[var(--waiter-ink)]">
            {table.label}
          </h2>
          <p className="mt-1 text-[12px] text-[var(--waiter-muted)]">
            {table.floor} · seats {table.capacity}
            {session ? (
              <>
                {" "}
                · {session.guests} guests · seated{" "}
                <AgeTimer iso={session.seatedAt} />
              </>
            ) : (
              " · free"
            )}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {order && <OrderStatusPill status={order.status} />}
          {order && <PaymentStatusPill status={order.paymentStatus} />}
        </div>
      </header>

      {/* Customer profile link — optional, editable after placing */}
      {order && !closed && (
        <div className="mt-3">
          {linkedCustomer ? (
            <button
              type="button"
              onClick={() => openSheet("edit")}
              className="flex w-full max-w-md items-center gap-2.5 rounded-xl border border-dashed border-[var(--waiter-divider)] px-3 py-2 text-left transition-colors hover:border-[#fc8019]/50"
            >
              <InitialAvatar name={linkedCustomer.displayName} size={28} />
              <span className="text-[12px] font-bold text-[var(--waiter-ink)]">
                {linkedCustomer.displayName}
              </span>
              {linkedCustomer.phone && (
                <span className="text-[11px] text-[var(--waiter-muted)]">
                  {linkedCustomer.phone}
                </span>
              )}
              <span className={cn("ml-auto text-[#fc8019]", CTA_TEXT)}>
                Change
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openSheet("edit")}
              className="flex w-full max-w-md items-center gap-2 rounded-xl border border-dashed border-[var(--waiter-divider)] px-3 py-2 text-left transition-colors hover:border-[#fc8019]/50"
            >
              <Users
                className="size-4 text-[var(--waiter-muted)]"
                aria-hidden
              />
              <span className="text-[12px] text-[var(--waiter-muted)]">
                Add customer details
              </span>
              <span className={cn("ml-auto text-[#fc8019]", CTA_TEXT)}>
                Optional
              </span>
            </button>
          )}
        </div>
      )}

      {/* Desktop / tablet actions (draft uses the floating bar below) */}
      {!isDraft && (
        <>
          <div className="mt-4 hidden items-center gap-2 sm:flex">
            {actions}
          </div>
          <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-[var(--waiter-divider)] bg-card/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
            {actions}
          </div>
        </>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <OrderTicket
            order={order}
            editable={!!isDraft}
            pendingItemId={pendingItemId}
            serving={serve.isPending}
            markingReady={markReady.isPending}
            onServe={(itemId) => {
              if (!order) return
              serve.mutate(
                { orderId: order.id, itemId },
                {
                  onSuccess: () => toast.success("Dish served"),
                  onError: (e) => toast.error(e.message),
                }
              )
            }}
            onReady={(itemId) => {
              if (!order) return
              markReady.mutate(
                { orderId: order.id, itemId },
                {
                  onSuccess: () => toast.success("Dish ready to serve"),
                  onError: (e) => toast.error(e.message),
                }
              )
            }}
            onQuantityChange={(itemId, quantity) => {
              if (!order) return
              setPendingItemId(itemId)
              updateLine.mutate(
                { orderId: order.id, itemId, quantity },
                {
                  onSettled: () => setPendingItemId(null),
                  onError: (e) => toast.error(e.message),
                }
              )
            }}
          />

          {requests.length > 0 && (
            <section className="space-y-2" aria-label="Guest calls">
              <h3 className="text-[13px] font-extrabold tracking-tight text-[var(--waiter-ink)]">
                Guest calls
              </h3>
              {requests.map((r) => (
                <RequestRow key={r.id} request={r} />
              ))}
            </section>
          )}
        </div>

        <div className="space-y-4">
          {order ? (
            <BillPanel
              order={order}
              canPay={
                !["draft", "completed", "cancelled", "rejected"].includes(
                  status ?? ""
                )
              }
              paying={pay.isPending}
              onRequestPay={openPayment}
            />
          ) : (
            <div className="rounded-2xl border border-dashed border-[var(--waiter-divider)] p-4 text-[12px] text-[var(--waiter-muted)]">
              {session
                ? "No order yet. Start one to add dishes."
                : "Table is free. Seat a party to start service."}
            </div>
          )}
        </div>
      </div>

      {/* Floating cart bar — the Swiggy PLACE ORDER moment */}
      {isDraft && order && (
        <div className="fixed inset-x-4 bottom-4 z-40 sm:inset-x-auto sm:left-1/2 sm:w-[min(560px,calc(100vw-2rem))] sm:-translate-x-1/2">
          <div className="flex items-center gap-3 rounded-xl bg-[#fc8019] px-4 py-3 text-white shadow-[0_6px_16px_rgba(252,128,25,0.35)]">
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-extrabold tabular-nums">
                {items.length} item{items.length === 1 ? "" : "s"}
              </div>
              <div className="text-[11px] text-white/85 tabular-nums">
                {formatMoneyExact(order.total)}
                {session ? ` · ${session.guests} guests` : ""}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="h-10 shrink-0 rounded-lg px-3 text-[11px] font-extrabold tracking-[0.08em] text-white/90 uppercase transition-colors hover:bg-white/10"
            >
              Add items
            </button>
            <button
              type="button"
              disabled={items.length === 0 || place.isPending}
              onClick={() => openSheet("place")}
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-white/15 px-4 text-[12px] font-extrabold tracking-[0.08em] uppercase transition-colors hover:bg-white/25 disabled:opacity-50"
            >
              Place order <span aria-hidden>›</span>
            </button>
          </div>
        </div>
      )}

      <SeatDialog
        open={seatOpen}
        onOpenChange={setSeatOpen}
        tableLabel={table.label}
        capacity={table.capacity}
        seating={seat.isPending}
        onSeat={(guests) =>
          seat.mutate(
            { tableId, tableLabel: table.label, guests },
            {
              onSuccess: () => {
                setSeatOpen(false)
                toast.success(`${table.label} seated`)
              },
              onError: (e) => toast.error(e.message),
            }
          )
        }
      />

      <MenuPicker
        open={menuOpen}
        onOpenChange={setMenuOpen}
        title={
          order ? `${table.label} · ${order.publicReference}` : table.label
        }
        adding={addItems.isPending}
        onAdd={async (lines) => {
          if (!order) throw new Error("Start an order first")
          try {
            await addItems.mutateAsync({ orderId: order.id, lines })
            toast.success(isDraft ? "Added to ticket" : "Sent to kitchen")
          } catch (e) {
            toast.error((e as Error).message)
            throw e
          }
        }}
      />

      <PlaceOrderDialog
        key={sheetKey}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        mode={sheetMode}
        subtitle={
          order
            ? `${table.label} · ${order.publicReference} · ${items.length} item${items.length === 1 ? "" : "s"} · ${formatMoneyExact(order.total)}`
            : table.label
        }
        initialPartySize={session?.guests ?? null}
        initialCustomer={linkedCustomer}
        placing={place.isPending || setCustomer.isPending}
        onSubmit={async (payload: PlaceOrderPayload) => {
          if (!order) return
          try {
            if (sheetMode === "place") {
              const res = await place.mutateAsync({
                orderId: order.id,
                tableId,
                guests: payload.guests,
                customer: payload.customer,
              })
              toast.success(
                res.customerName
                  ? `Order placed · ${res.customerName}`
                  : "Order placed"
              )
            } else {
              const res = await setCustomer.mutateAsync({
                orderId: order.id,
                tableId,
                guests: payload.guests,
                customer: payload.customer,
              })
              toast.success(
                res.customerName
                  ? `Customer set to ${res.customerName}`
                  : "Customer details removed"
              )
            }
          } catch (e) {
            toast.error((e as Error).message)
            throw e
          }
        }}
      />

      <PaymentDialog
        key={paymentKey}
        open={payOpen}
        onOpenChange={setPayOpen}
        balanceMinor={order ? balanceFor(order) : 0}
        reference={order?.publicReference ?? table.label}
        paying={pay.isPending}
        onPay={async (amountMinor, method) => {
          if (!order) throw new Error("Order not found")
          await pay.mutateAsync({
            orderId: order.id,
            tableId,
            amountMinor,
            method,
          })
          toast.success("Payment recorded")
        }}
      />
    </div>
  )
}
