"use client"

/**
 * Order workspace (plan §5.2 detail) — items, options, station progress,
 * totals, payments, timeline, linked guest calls and the audited manager
 * actions (accept/advance, reasoned cancel/reject, reasoned ETA update,
 * table reassignment for dine-in orders).
 */
import * as React from "react"

import { Button } from "@/components/ui/button"
import { AgeTimer } from "@/components/dashboard/age-timer"
import { SlideOver } from "@/components/dashboard/slide-over"
import {
  OrderStatusPill,
  PaymentStatusPill,
} from "@/components/dashboard/status-pills"
import { useOrderDetail } from "@/components/dashboard/queries/orders"
import { useServiceRequests } from "@/components/dashboard/queries/service-requests"
import { formatClock, formatDateTime, usd } from "@/lib/manager/format"
import { tableIdForLabel } from "@/lib/mock-data/waiter"

import {
  useManagerEvents,
  useManagerFloorActions,
  useManagerOrderActions,
  useManagerStaff,
  useOrderEta,
  useSetOrderEta,
} from "../queries/manager"
import { ReasonDialog } from "./reason-dialog"

const NEXT_ACTIONS: Record<string, { label: string; toStatus: string }[]> = {
  submitted: [{ label: "Accept order", toStatus: "accepted" }],
  accepted: [{ label: "Start preparing", toStatus: "preparing" }],
  preparing: [{ label: "Mark ready", toStatus: "ready" }],
  ready: [{ label: "Mark served", toStatus: "served" }],
  served: [{ label: "Complete order", toStatus: "completed" }],
}

export function OrderDetailPanel({
  orderId,
  onClose,
}: {
  orderId: string
  onClose: () => void
}) {
  const { data: order, isLoading } = useOrderDetail(orderId)
  const actions = useManagerOrderActions()
  const floorActions = useManagerFloorActions()
  const eta = useOrderEta(orderId)
  const setEta = useSetOrderEta()
  const staff = useManagerStaff()
  const events = useManagerEvents({ entityId: orderId, limit: 10 })
  const requests = useServiceRequests({ status: "all" })

  const [reasonAction, setReasonAction] = React.useState<
    "cancel" | "reject" | null
  >(null)
  const [etaOpen, setEtaOpen] = React.useState(false)
  const [etaMinutes, setEtaMinutes] = React.useState(10)
  const [assignOpen, setAssignOpen] = React.useState(false)

  const linkedCalls = React.useMemo(
    () =>
      (requests.data?.items ?? []).filter(
        (request) =>
          order?.tableLabel != null &&
          request.tableLabel === order.tableLabel &&
          !["completed", "cancelled"].includes(request.status)
      ),
    [requests.data, order]
  )

  if (!order) {
    return (
      <SlideOver
        open
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        title={isLoading ? "Loading order…" : "Order not found"}
        subtitle={orderId}
      >
        <p className="text-[13px] text-muted-foreground">
          {isLoading
            ? "Fetching the latest order snapshot."
            : "This order no longer exists in the mock dataset."}
        </p>
      </SlideOver>
    )
  }

  const paid =
    order.amountPaidMinor ?? (order.paymentStatus === "paid" ? order.total : 0)
  const balance = Math.max(0, order.total - paid)
  const terminal = ["completed", "cancelled", "rejected"].includes(order.status)
  const nextActions = NEXT_ACTIONS[order.status] ?? []
  const tableId = tableIdForLabel(order.tableLabel)
  const busy = actions.isPending || floorActions.isPending || setEta.isPending

  return (
    <>
      <SlideOver
        open
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        title={
          <span className="flex flex-wrap items-center gap-2">
            {order.publicReference}
            <OrderStatusPill status={order.status} />
            <PaymentStatusPill status={order.paymentStatus} />
          </span>
        }
        subtitle={`${order.tableLabel ?? "Counter"} · placed ${formatClock(order.placedAt)}`}
        width={560}
      >
        <div className="space-y-5">
          {/* Meta */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
            <Meta
              label="Channel"
              value={order.orderingMode.replace("_", " ")}
            />
            <Meta label="Placed" value={formatDateTime(order.placedAt)} />
            <Meta label="Subtotal" value={usd(order.subtotal)} />
            <Meta label="Tax" value={usd(order.taxTotal)} />
            <Meta label="Tip" value={usd(order.tipTotal)} />
            <Meta label="Total" value={usd(order.total)} strong />
            <Meta label="Paid" value={usd(paid)} />
            <Meta label="Balance" value={usd(balance)} strong={balance > 0} />
            {eta && (
              <Meta
                label="Promised time"
                value={`+${eta.minutes}m${eta.reason ? ` · ${eta.reason}` : ""}`}
              />
            )}
            <Meta
              label="Age"
              value={
                <AgeTimer
                  iso={order.placedAt}
                  warnAtMin={10}
                  dangerAtMin={20}
                />
              }
            />
          </dl>

          {/* Items */}
          <section>
            <SectionTitle>Items · station progress</SectionTitle>
            <ul className="space-y-2">
              {order.items.map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl border border-border bg-card p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium">
                        {item.quantity} × {item.name}
                      </div>
                      {item.modifiers.length > 0 && (
                        <div className="mt-0.5 text-[12px] text-muted-foreground">
                          {item.modifiers
                            .map((modifier) => modifier.name)
                            .join(" • ")}
                        </div>
                      )}
                      {item.notes && (
                        <div className="mt-0.5 text-[12px] text-muted-foreground italic">
                          “{item.notes}”
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-[13px] font-medium tabular-nums">
                        {usd(item.lineTotal)}
                      </div>
                      <div className="mt-0.5 flex items-center justify-end gap-1.5 text-[11px] text-muted-foreground">
                        {item.station && <span>{item.station}</span>}
                        {item.status && (
                          <OrderStatusPill status={item.status} />
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Payments */}
          <section>
            <SectionTitle>Confirmed payments</SectionTitle>
            {order.payments.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">
                No payments recorded yet — balance {usd(balance)}.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {order.payments.map((payment) => (
                  <li
                    key={payment.id}
                    className="flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2 text-[13px]"
                  >
                    <span className="capitalize">{payment.method}</span>
                    <span className="flex items-center gap-2">
                      <PaymentStatusPill status={payment.status} />
                      <span className="font-medium tabular-nums">
                        {usd(payment.amount)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Linked calls */}
          {linkedCalls.length > 0 && (
            <section>
              <SectionTitle>Linked guest calls</SectionTitle>
              <ul className="space-y-1.5">
                {linkedCalls.map((request) => (
                  <li
                    key={request.id}
                    className="flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2 text-[12px]"
                  >
                    <span className="capitalize">{request.type}</span>
                    <span className="text-muted-foreground">
                      {request.status} · {formatClock(request.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Timeline */}
          <section>
            <SectionTitle>Timeline</SectionTitle>
            <ol className="space-y-2">
              {order.transitions.map((transition) => (
                <li key={transition.id} className="flex gap-3 text-[12px]">
                  <span className="w-16 shrink-0 text-muted-foreground">
                    {formatClock(transition.createdAt)}
                  </span>
                  <span>
                    <span className="font-medium">{transition.toStatus}</span>
                    <span className="text-muted-foreground">
                      {" "}
                      · {transition.actorType}
                      {transition.reason ? ` · ${transition.reason}` : ""}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {/* Manager actions log */}
          {(events.data ?? []).length > 0 && (
            <section>
              <SectionTitle>Manager actions</SectionTitle>
              <ul className="space-y-1.5">
                {(events.data ?? []).map((event) => (
                  <li
                    key={event.id}
                    className="rounded-xl bg-muted/60 px-3 py-2 text-[12px]"
                  >
                    <span className="font-medium">{event.action}</span>
                    {event.reason && (
                      <span className="text-muted-foreground">
                        {" "}
                        · {event.reason}
                      </span>
                    )}
                    <span className="text-muted-foreground">
                      {" "}
                      · {formatClock(event.at)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Actions */}
          <section className="border-t border-border pt-4">
            {terminal ? (
              <p className="rounded-xl bg-muted/60 px-3 py-2 text-[12px] text-muted-foreground">
                This order is {order.status} — no further operational actions.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {nextActions.map((action) => (
                  <Button
                    key={action.toStatus}
                    size="sm"
                    className="rounded-lg text-[12px]"
                    disabled={busy}
                    onClick={() =>
                      actions.mutate({
                        orderId: order.id,
                        reference: order.publicReference,
                        toStatus: action.toStatus,
                      })
                    }
                  >
                    {action.label}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-lg text-[12px]"
                  disabled={busy}
                  onClick={() => setEtaOpen(true)}
                >
                  Update ETA
                </Button>
                {tableId && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-lg text-[12px]"
                    disabled={busy}
                    onClick={() => setAssignOpen(true)}
                  >
                    Reassign table
                  </Button>
                )}
                {order.status === "submitted" && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-lg text-[12px] text-destructive"
                    disabled={busy}
                    onClick={() => setReasonAction("reject")}
                  >
                    Reject
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-lg text-[12px] text-destructive"
                  disabled={busy}
                  onClick={() => setReasonAction("cancel")}
                >
                  Cancel order
                </Button>
              </div>
            )}
          </section>
        </div>
      </SlideOver>

      {/* Cancel / reject with reason */}
      <ReasonDialog
        open={reasonAction !== null}
        onOpenChange={(open) => {
          if (!open) setReasonAction(null)
        }}
        title={reasonAction === "reject" ? "Reject order" : "Cancel order"}
        description={`${order.publicReference} · ${order.tableLabel ?? "Counter"} · ${usd(order.total)}`}
        placeholder={
          reasonAction === "reject"
            ? "e.g. items unavailable, guest changed mind"
            : "e.g. guest cancelled, duplicate order"
        }
        confirmLabel={reasonAction === "reject" ? "Reject" : "Cancel order"}
        pending={actions.isPending}
        onConfirm={(reason) => {
          actions.mutate({
            orderId: order.id,
            reference: order.publicReference,
            toStatus: reasonAction === "reject" ? "rejected" : "cancelled",
            reason,
          })
          setReasonAction(null)
        }}
      />

      {/* ETA override */}
      <ReasonDialog
        open={etaOpen}
        onOpenChange={setEtaOpen}
        title="Update promised time"
        description="Shown to guests and staff as the revised ETA."
        placeholder="e.g. large party on the grill"
        confirmLabel="Set ETA"
        pending={setEta.isPending}
        extra={
          <label className="block text-[12px] font-medium text-foreground">
            Extra minutes
            <input
              type="number"
              min={1}
              max={120}
              value={etaMinutes}
              onChange={(event) =>
                setEtaMinutes(Math.max(1, Number(event.target.value) || 1))
              }
              className="mt-1.5 block h-10 w-28 rounded-xl border border-border bg-card px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        }
        onConfirm={(reason) => {
          setEta.mutate({
            orderId: order.id,
            reference: order.publicReference,
            minutes: etaMinutes,
            reason,
          })
          setEtaOpen(false)
        }}
      />

      {/* Reassign the order's table to another server */}
      <ReasonDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        title="Reassign service"
        description={`Assign ${order.tableLabel ?? "this table"} to another team member.`}
        label="Note"
        placeholder="e.g. covering section for break"
        confirmLabel="Close"
        pending={false}
        extra={
          <div className="space-y-1.5">
            {(staff.data ?? []).map((member) => (
              <Button
                key={member.id}
                type="button"
                variant="outline"
                size="sm"
                className="w-full justify-start rounded-xl text-[12px]"
                disabled={floorActions.isPending}
                onClick={() => {
                  if (!tableId) return
                  floorActions.mutate({
                    kind: "reassign",
                    tableId,
                    tableLabel: order.tableLabel ?? tableId,
                    assigneeId: member.id,
                    assigneeName: member.name,
                  })
                  setAssignOpen(false)
                }}
              >
                {member.name} · {member.role}
              </Button>
            ))}
          </div>
        }
        onConfirm={() => setAssignOpen(false)}
      />
    </>
  )
}

// ── Sub-components ──────────────────────────────────────────────────────

function Meta({
  label,
  value,
  strong,
}: {
  label: string
  value: React.ReactNode
  strong?: boolean
}) {
  return (
    <div>
      <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd
        className={
          strong
            ? "mt-0.5 text-[14px] font-semibold tabular-nums"
            : "mt-0.5 tabular-nums"
        }
      >
        {value}
      </dd>
    </div>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2 text-[12px] font-medium tracking-wide text-muted-foreground uppercase">
      {children}
    </h3>
  )
}
