"use client"

import * as React from "react"
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { StorefrontAddress } from "@/lib/mock-data/storefront"
import { cn } from "@/lib/utils"

import { STORE_CARD } from "../common/ui"
import { removeAddress, useAddresses } from "../lib/storefront-state"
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
    <div className="space-y-4">
      <header>
        <h1 className="text-[24px] font-extrabold tracking-tight text-[var(--store-ink)]">
          Addresses
        </h1>
        <p className="mt-0.5 text-[12px] text-[var(--store-muted)]">
          Saved for faster delivery checkout.
        </p>
      </header>

      {addresses.length === 0 ? (
        <div className="space-y-3 py-14 text-center">
          <p className="text-[13px] font-semibold text-[var(--store-ink)]">
            No addresses yet
          </p>
          <Button className="h-11 rounded-xl px-6" onClick={openNew}>
            <Plus className="size-4" aria-hidden />
            Add address
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {addresses.map((address) => (
            <div key={address.id} className={STORE_CARD + " p-3.5"}>
              <div className="flex items-start gap-3">
                <MapPin
                  className="mt-0.5 size-4 shrink-0 text-[#e06d0c]"
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-extrabold tracking-wide text-[var(--store-ink)] uppercase">
                    {address.label}
                  </div>
                  <div className="mt-0.5 text-[12px] text-[var(--store-muted)]">
                    {address.line1}, {address.area}, {address.city}
                  </div>
                  {address.instructions && (
                    <div className="mt-0.5 text-[11px] text-[var(--store-muted)] italic">
                      “{address.instructions}”
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Edit ${address.label} address`}
                    onClick={() => openEdit(address)}
                    className="grid size-9 place-items-center rounded-lg border border-[var(--store-divider)] text-[var(--store-muted)]"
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
                    className="grid size-9 place-items-center rounded-lg border border-[var(--store-divider)] text-[var(--store-muted)] hover:text-[#e84a4a]"
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                  </button>
                </div>
              </div>
              {pendingDelete === address.id && (
                <div className="mt-3 flex items-center justify-end gap-2 border-t border-dashed border-[var(--store-divider)] pt-3">
                  <span className="text-[11px] font-semibold text-[var(--store-muted)]">
                    Delete this address?
                  </span>
                  <button
                    type="button"
                    className="text-[11px] font-bold text-[var(--store-muted)] uppercase"
                    onClick={() => setPendingDelete(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={cn(
                      "text-[11px] font-bold text-[#e84a4a] uppercase"
                    )}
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
            className="h-11 w-full rounded-xl text-[12px] font-bold"
            onClick={openNew}
          >
            <Plus className="size-4" aria-hidden />
            Add another address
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
