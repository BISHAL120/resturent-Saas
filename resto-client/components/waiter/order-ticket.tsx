import { Minus, Plus } from "lucide-react"

import { EmptyState } from "@/components/dashboard/empty-state"
import { OrderStatusPill } from "@/components/dashboard/status-pills"
import { dishImageFor } from "@/lib/mock-data/waiter"
import { cn } from "@/lib/utils"

import { formatMoneyExact } from "./format"
import { DishThumb } from "./ui"
import type { OrderListItem } from "@/components/dashboard/queries/orders"

/** Swiggy-style green stepper for draft ticket lines. */
function Stepper({
  name,
  quantity,
  pending,
  onChange,
}: {
  name: string
  quantity: number
  pending: boolean
  onChange: (next: number) => void
}) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label={quantity <= 1 ? `Remove ${name}` : `Remove one ${name}`}
        disabled={pending}
        onClick={() => onChange(quantity - 1)}
        className="grid size-10 place-items-center rounded-lg border border-[#48c479] text-[#48c479] transition-colors hover:bg-[#48c479]/10 disabled:opacity-50 sm:size-8"
      >
        <Minus className="size-4" />
      </button>
      <span className="w-6 text-center text-[13px] font-extrabold text-[#48c479] tabular-nums">
        {quantity}
      </span>
      <button
        type="button"
        aria-label={`Add one ${name}`}
        disabled={pending}
        onClick={() => onChange(quantity + 1)}
        className="grid size-10 place-items-center rounded-lg border border-[#48c479] text-[#48c479] transition-colors hover:bg-[#48c479]/10 disabled:opacity-50 sm:size-8"
      >
        <Plus className="size-4" />
      </button>
    </div>
  )
}

/**
 * The table's ticket. Draft orders get green quantity steppers (Swiggy
 * stepper); sent orders show kitchen status per line instead.
 */
export function OrderTicket({
  order,
  editable,
  pendingItemId,
  onQuantityChange,
  onServe,
  onReady,
  serving,
  markingReady,
}: {
  order: OrderListItem | null
  editable: boolean
  pendingItemId: string | null
  onQuantityChange: (itemId: string, quantity: number) => void
  onServe: (itemId: string) => void
  onReady: (itemId: string) => void
  serving: boolean
  markingReady: boolean
}) {
  const items = order?.items ?? []
  const closed = ["completed", "cancelled", "rejected"].includes(
    order?.status ?? ""
  )

  return (
    <div className="rounded-2xl border border-[var(--waiter-divider)] bg-card p-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="text-[15px] font-extrabold tracking-tight text-[var(--waiter-ink)]">
          Your order
        </div>
        {order && (
          <span className="font-mono text-[11px] text-[var(--waiter-muted)]">
            {order.publicReference}
          </span>
        )}
      </div>

      {!editable &&
        items.some((it) =>
          ["submitted", "accepted", "preparing"].includes(it.status ?? "")
        ) && (
          <p className="mt-2 text-[11px] text-[var(--waiter-muted)]">
            Mock kitchen: use “Demo: ready” to simulate a prepared dish.
          </p>
        )}
      {items.length === 0 ? (
        <EmptyState
          title="No items yet"
          description={
            editable
              ? "Add dishes from the menu to start the order."
              : "Nothing has been added yet."
          }
        />
      ) : (
        <ul>
          {items.map((item) => {
            const pending = pendingItemId === item.id
            return (
              <li
                key={item.id}
                className={cn(
                  "flex flex-wrap items-center gap-3 border-b border-dashed border-[var(--waiter-divider)] py-3 last:border-b-0"
                )}
              >
                <DishThumb
                  src={dishImageFor(item.name)}
                  alt={item.name}
                  size={44}
                />

                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-bold text-[var(--waiter-ink)]">
                    {item.name}
                  </div>
                  <div className="text-[11px] text-[var(--waiter-muted)]">
                    <span className="capitalize">
                      {item.station ?? "kitchen"}
                    </span>
                    {item.modifiers?.length
                      ? ` · ${item.modifiers.map((m) => m.name).join(", ")}`
                      : ""}
                    {item.notes ? ` · ${item.notes}` : ""}
                  </div>
                </div>

                {editable ? (
                  <Stepper
                    name={item.name}
                    quantity={item.quantity}
                    pending={pending}
                    onChange={(next) => onQuantityChange(item.id, next)}
                  />
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-extrabold text-[var(--waiter-muted)] tabular-nums">
                      {item.quantity}×
                    </span>
                    {item.status && <OrderStatusPill status={item.status} />}
                    {item.status === "ready" && !closed && (
                      <button
                        type="button"
                        disabled={serving}
                        onClick={() => onServe(item.id)}
                        aria-label={`Serve ${item.name}`}
                        className="h-9 rounded-lg bg-[#48c479] px-3 text-[11px] font-bold text-white disabled:opacity-50"
                      >
                        Serve
                      </button>
                    )}
                    {["submitted", "accepted", "preparing"].includes(
                      item.status ?? ""
                    ) && !closed && (
                      <button
                        type="button"
                        disabled={markingReady}
                        onClick={() => onReady(item.id)}
                        aria-label={`Mark ${item.name} ready in demo`}
                        className="h-9 rounded-lg border border-dashed border-[var(--waiter-divider)] px-2 text-[11px] font-semibold text-[var(--waiter-muted)] disabled:opacity-50"
                      >
                        Demo: ready
                      </button>
                    )}
                  </div>
                )}

                <span className="w-16 text-right text-[13px] font-semibold text-[var(--waiter-ink)] tabular-nums">
                  {formatMoneyExact(item.lineTotal)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
