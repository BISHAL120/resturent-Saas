"use client"

import * as React from "react"
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { StorefrontAddress } from "@/lib/mock-data/storefront"
import { removeAddress, useAddresses } from "@/lib/storefront/state"

import { AddressSheet } from "../checkout/address-sheet"

/** Manage saved delivery addresses. */
export function AddressesView() {
  const addresses = useAddresses()
  const [sheetOpen, setSheetOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<StorefrontAddress | null>(null)
  const [pendingDelete, setPendingDelete] = React.useState<string | null>(null)

  function openNew() {
    setEditing(null)
    setSheetOpen(true)
  }

  function openEdit(address: StorefrontAddress) {
    setEditing(address)
    setSheetOpen(true)
  }

  return (
    <div className="space-y-4 pt-3">
      <header>
        <h1 className="text-[22px] leading-7 font-bold text-[var(--foreground)]">
          Addresses
        </h1>
        <p className="mt-0.5 text-[13px] text-[var(--store8-text-secondary)]">
          Saved for faster delivery checkout.
        </p>
      </header>

      {addresses.length === 0 ? (
        <div className="space-y-3 py-14 text-center">
          <p className="text-[15px] font-semibold text-[var(--foreground)]">
            No addresses yet
          </p>
          <Button
            className="h-11 rounded-[12px] px-6 text-[14px] font-semibold"
            onClick={openNew}
          >
            <Plus className="size-4" aria-hidden />
            Add Address
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {addresses.map((address) => (
            <div
              key={address.id}
              className="rounded-[16px] bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.05)]"
            >
              <div className="flex items-start gap-3">
                <MapPin
                  className="mt-0.5 size-4 shrink-0 text-[var(--brand)]"
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold tracking-wide text-[var(--foreground)] uppercase">
                    {address.label}
                  </div>
                  <div className="mt-0.5 text-[13px] text-[var(--store8-text-secondary)]">
                    {address.line1}, {address.area}, {address.city}
                  </div>
                  {address.instructions && (
                    <div className="mt-0.5 text-[12px] text-[var(--store8-text-muted)] italic">
                      “{address.instructions}”
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Edit ${address.label} address`}
                    onClick={() => openEdit(address)}
                    className="grid size-9 place-items-center rounded-[10px] border border-[var(--border)] text-[var(--store8-text-secondary)]"
                  >
                    <Pencil className="size-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${address.label} address`}
                    onClick={() =>
                      setPendingDelete((current) =>
                        current === address.id ? null : address.id
                      )
                    }
                    className="grid size-9 place-items-center rounded-[10px] border border-[var(--border)] text-[var(--store8-text-secondary)] hover:text-[var(--store8-danger)]"
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                  </button>
                </div>
              </div>

              {pendingDelete === address.id && (
                <div className="mt-3 flex items-center justify-end gap-3 border-t border-dashed border-[var(--border)] pt-3">
                  <span className="text-[12px] text-[var(--store8-text-secondary)]">
                    Delete this address?
                  </span>
                  <button
                    type="button"
                    className="text-[12px] font-semibold text-[var(--store8-text-secondary)] uppercase"
                    onClick={() => setPendingDelete(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="text-[12px] font-semibold text-[var(--store8-danger)] uppercase"
                    onClick={() => {
                      removeAddress(address.id)
                      setPendingDelete(null)
                    }}
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          ))}

          <Button
            variant="outline"
            className="h-12 w-full rounded-[12px] text-[14px] font-semibold"
            onClick={openNew}
          >
            <Plus className="size-4" aria-hidden />
            Add Another Address
          </Button>
        </div>
      )}

      <AddressSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        address={editing}
      />
    </div>
  )
}
