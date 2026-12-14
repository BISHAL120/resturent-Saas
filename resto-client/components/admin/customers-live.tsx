"use client"

/**
 * Admin customers — search, review and edit guest profiles.
 */
import * as React from "react"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { formatMoney } from "@/lib/format"

import { ExportButton } from "./export-button"
import {
  useAdminCustomers,
  useUpdateCustomer,
  type AdminCustomer,
} from "./queries/live"

export function CustomersLive() {
  const [searchDraft, setSearchDraft] = React.useState("")
  const [search, setSearch] = React.useState("")
  const [editing, setEditing] = React.useState<AdminCustomer | null>(null)

  const query = useAdminCustomers(search)
  const customers = query.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle="Guest profiles, consent and lifetime value."
        actions={
          <ExportButton
            path="/api/v1/admin/exports/customers"
            filename="customers.csv"
            label="Export CSV"
          />
        }
      />

      <form
        className="mb-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          setSearch(searchDraft.trim())
        }}
      >
        <Input
          value={searchDraft}
          onChange={(event) => setSearchDraft(event.target.value)}
          placeholder="Search name, phone or email"
          className="max-w-sm rounded-xl"
          aria-label="Search customers"
        />
        <Button type="submit" variant="outline" className="rounded-xl">
          Search
        </Button>
        {search && (
          <Button
            type="button"
            variant="ghost"
            className="rounded-xl"
            onClick={() => {
              setSearch("")
              setSearchDraft("")
            }}
          >
            Clear
          </Button>
        )}
      </form>

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error ? query.error.message : "Could not load customers."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : customers.length === 0 ? (
        <EmptyState
          title={search ? "No customers match" : "No customers yet"}
          description={
            search
              ? "Try a different name, phone or email."
              : "Guest profiles appear here after orders include contact details."
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Guest</th>
                <th className="px-4 py-2.5 font-medium">Contact</th>
                <th className="px-4 py-2.5 font-medium">Visits</th>
                <th className="px-4 py-2.5 font-medium">Spend</th>
                <th className="px-4 py-2.5 font-medium">Consent</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {customers.map((customer) => (
                <tr key={customer.id}>
                  <td className="px-4 py-3 font-medium">
                    {customer.name ?? "Unnamed guest"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {customer.phone ?? customer.email ?? "—"}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{customer.visitCount}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatMoney(customer.totalSpentMinor)}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {customer.marketingOptIn ? "Opted in" : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-lg"
                      onClick={() => setEditing(customer)}
                    >
                      Edit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {query.hasNextPage && (
            <div className="border-t border-border p-3 text-center">
              <Button
                variant="outline"
                className="rounded-xl"
                disabled={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
              >
                {query.isFetchingNextPage ? "Loading…" : "Load more"}
              </Button>
            </div>
          )}
        </div>
      )}

      <CustomerDialog
        key={editing?.id ?? "none"}
        customer={editing}
        onClose={() => setEditing(null)}
      />
    </div>
  )
}

function CustomerDialog({
  customer,
  onClose,
}: {
  customer: AdminCustomer | null
  onClose: () => void
}) {
  const update = useUpdateCustomer()
  const [name, setName] = React.useState(customer?.name ?? "")
  const [notes, setNotes] = React.useState(customer?.notes ?? "")
  const [consent, setConsent] = React.useState(customer?.marketingOptIn ?? false)

  return (
    <Dialog
      open={customer !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-semibold">Edit customer</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <label className="block text-xs font-medium" htmlFor="customer-name">
            Name
          </label>
          <Input
            id="customer-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="rounded-xl"
          />

          <label className="block text-xs font-medium" htmlFor="customer-notes">
            Notes
          </label>
          <textarea
            id="customer-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={4}
            className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
          />

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            Marketing consent
          </label>

          {update.isError && (
            <p className="text-xs text-destructive">
              {update.error instanceof Error ? update.error.message : "Could not save."}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="rounded-xl"
            disabled={update.isPending || !customer}
            onClick={() => {
              if (!customer) return
              update.mutate(
                {
                  customerId: customer.id,
                  name,
                  notes,
                  marketingOptIn: consent,
                },
                { onSuccess: onClose },
              )
            }}
          >
            {update.isPending ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}