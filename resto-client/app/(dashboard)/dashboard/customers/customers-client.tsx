/**
 * Customers — paginated list + search + slide-over profile.
 */
"use client"

import * as React from "react"

import { toast } from "sonner"

import { DataTable, type DataTableColumn } from "@/components/dashboard/data-table"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { SlideOver } from "@/components/dashboard/slide-over"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import {
  useCustomerDetail,
  useCustomerLoyalty,
  useCustomers,
  type Customer,
} from "@/components/dashboard/queries/customers"

export function CustomersClient() {
  const [search, setSearch] = React.useState("")
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  const [openId, setOpenId] = React.useState<string | null>(null)

  React.useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => clearTimeout(id)
  }, [search])

  const list = useCustomers({ q: debouncedSearch || undefined, limit: 100 })

  const columns = React.useMemo<Array<DataTableColumn<Customer>>>(
    () => [
      {
        id: "name",
        header: "Name",
        cell: (r) => <span className="font-medium">{r.displayName}</span>,
        sortValue: (r) => r.displayName.toLowerCase(),
      },
      {
        id: "phone",
        header: "Phone",
        cell: (r) => (
          <span className="font-mono text-[12px]">
            {r.phone ?? (
              <span className="text-muted-foreground">—</span>
            )}
            {r.phoneVerified && (
              <span
                className="ml-1 text-emerald-600 dark:text-emerald-300"
                title="Verified"
              >
                ✓
              </span>
            )}
          </span>
        ),
      },
      {
        id: "email",
        header: "Email",
        cell: (r) => r.email ?? <span className="text-muted-foreground">—</span>,
      },
      {
        id: "tags",
        header: "Tags",
        cell: (r) =>
          r.tags.length === 0 ? (
            <span className="text-muted-foreground">—</span>
          ) : (
            <div className="flex flex-wrap gap-1">
              {r.tags.slice(0, 3).map((t) => (
                <span
                  key={t}
                  className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground"
                >
                  {t}
                </span>
              ))}
              {r.tags.length > 3 && (
                <span className="text-[10px] text-muted-foreground">
                  +{r.tags.length - 3}
                </span>
              )}
            </div>
          ),
      },
      {
        id: "status",
        header: "Status",
        cell: (r) => (
          <span
            className={
              "text-[10px] px-1.5 py-0.5 rounded-full font-medium capitalize " +
              (r.status === "active"
                ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200"
                : r.status === "merged"
                ? "bg-sky-100 text-sky-900 dark:bg-sky-900/30 dark:text-sky-200"
                : "bg-rose-100 text-rose-900 dark:bg-rose-900/30 dark:text-rose-200")
            }
          >
            {r.status}
          </span>
        ),
      },
      {
        id: "since",
        header: "Customer since",
        align: "right",
        cell: (r) => (
          <span className="text-[12px] text-muted-foreground tabular-nums">
            {r.createdAt.slice(0, 10)}
          </span>
        ),
        sortValue: (r) => r.createdAt,
      },
    ],
    [],
  )

  const rows = list.data?.items ?? []
  const open = openId
    ? rows.find((r) => r.id === openId) ?? { id: openId, displayName: "…" }
    : null

  return (
    <div className="space-y-4">
      <PageHeader
        title="Customers"
        subtitle="Profiles · contacts · loyalty."
        actions={
          <Button className="rounded-xl" disabled>
            + Add customer
          </Button>
        }
      />

      <div className="flex items-center gap-2">
        <Input
          placeholder="Search by name, phone, email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="rounded-xl h-9 max-w-md"
        />
        <div className="text-[11px] text-muted-foreground tabular-nums">
          {rows.length} result{rows.length === 1 ? "" : "s"}
        </div>
      </div>

      {list.isLoading && rows.length === 0 ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-12 rounded-2xl bg-muted animate-pulse"
            />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No customers yet"
          description="Customers are created when visitors place orders. They show up here once the first order is captured."
        />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          getRowId={(r) => r.id}
          onRowClick={(r) => setOpenId(r.id)}
          defaultSort={{ id: "since", dir: "desc" }}
        />
      )}

      <SlideOver
        open={!!open}
        onOpenChange={(o) => !o && setOpenId(null)}
        title={open?.displayName ?? "Customer"}
        subtitle={open?.id ? open.id.slice(-8) : undefined}
      >
        {openId && <CustomerProfile id={openId} />}
      </SlideOver>
    </div>
  )
}

function CustomerProfile({ id }: { id: string }) {
  const detail = useCustomerDetail(id)
  const loyalty = useCustomerLoyalty(id)

  if (detail.isLoading || !detail.data) {
    return (
      <div className="space-y-3">
        <div className="h-6 w-32 rounded bg-muted animate-pulse" />
        <div className="h-20 rounded-2xl bg-muted animate-pulse" />
      </div>
    )
  }

  const c = detail.data

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-card border border-border p-4 space-y-2">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
          Profile
        </div>
        <Field label="Display name" value={c.displayName} />
        <Field
          label="Phone"
          value={
            c.phone ? (
              <span className="font-mono">
                {c.phone}
                {c.phoneVerified && (
                  <span className="ml-1 text-emerald-600 dark:text-emerald-300">
                    ✓
                  </span>
                )}
              </span>
            ) : (
              <span className="text-muted-foreground">—</span>
            )
          }
        />
        <Field
          label="Email"
          value={
            c.email ? (
              <span>
                {c.email}
                {c.emailVerified && (
                  <span className="ml-1 text-emerald-600 dark:text-emerald-300">
                    ✓
                  </span>
                )}
              </span>
            ) : (
              <span className="text-muted-foreground">—</span>
            )
          }
        />
        <Field
          label="Language"
          value={c.language ?? <span className="text-muted-foreground">—</span>}
        />
        <Field
          label="Birthday"
          value={c.birthday?.slice(0, 10) ?? (
            <span className="text-muted-foreground">—</span>
          )}
        />
      </section>

      {c.tags.length > 0 && (
        <section className="rounded-2xl bg-card border border-border p-4">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-2">
            Tags
          </div>
          <div className="flex flex-wrap gap-1">
            {c.tags.map((t) => (
              <span
                key={t}
                className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-foreground"
              >
                {t}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl bg-card border border-border p-4 space-y-2">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
          Loyalty
        </div>
        {loyalty.isLoading ? (
          <div className="h-10 rounded bg-muted animate-pulse" />
        ) : loyalty.isError || !loyalty.data ? (
          <div className="text-[12px] text-muted-foreground">
            No loyalty account on file.
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat
              label="Balance"
              value={loyalty.data.pointsBalance.toLocaleString()}
              accent
            />
            <Stat
              label="Lifetime"
              value={loyalty.data.lifetimePoints.toLocaleString()}
            />
            <Stat label="Tier" value={loyalty.data.tier} />
          </div>
        )}
      </section>

      <Separator />

      <div className="text-[11px] text-muted-foreground">
        Customer since {c.createdAt.slice(0, 10)}
      </div>
    </div>
  )
}

function Field({
  label,
  value,
}: {
  label: string
  value: React.ReactNode
}) {
  return (
    <div className="flex items-baseline justify-between gap-2 text-[12px]">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  )
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string
  value: string | number
  accent?: boolean
}) {
  return (
    <div className="rounded-xl bg-muted/40 p-2">
      <div
        className={
          "text-[18px] font-semibold tabular-nums " +
          (accent
            ? "text-primary"
            : "text-foreground")
        }
      >
        {value}
      </div>
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground mt-0.5">
        {label}
      </div>
    </div>
  )
}
