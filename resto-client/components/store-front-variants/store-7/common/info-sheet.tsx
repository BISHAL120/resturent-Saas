"use client"

import * as React from "react"
import { Clock, ExternalLink, MapPin, Phone, Share2 } from "lucide-react"

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

import { useStorefrontRestaurant } from "@/components/storefront/queries/storefront"

/** Restaurant info — hours, location, contact and social links. */
export function InfoSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const restaurant = useStorefrontRestaurant()
  const mapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    restaurant.mapQuery
  )}`

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="store-scope flex max-h-[88dvh] flex-col gap-0 rounded-t-3xl border-t-0 p-0 pb-[env(safe-area-inset-bottom)]"
      >
        <SheetHeader className="border-b border-[var(--store-divider)] px-5 pt-5 pb-4 text-left">
          <SheetTitle className="text-[18px] font-extrabold tracking-tight text-[var(--store-ink)]">
            Restaurant info
          </SheetTitle>
          <SheetDescription className="text-[12px] text-[var(--store-muted)]">
            {restaurant.tagline}
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
          <div className="flex items-start gap-3 rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] p-3.5">
            <Clock
              className="mt-0.5 size-4 shrink-0 text-[#fc8019]"
              aria-hidden
            />
            <div>
              <div className="text-[13px] font-bold text-[var(--store-ink)]">
                Opening hours
              </div>
              {restaurant.hours.map((h) => (
                <div
                  key={h.days}
                  className="text-[12px] text-[var(--store-muted)]"
                >
                  {h.days} · {h.time}
                </div>
              ))}
              <div className="mt-1 text-[11px] font-semibold text-[#1f7a4d]">
                Open now · closes {restaurant.closesAt}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] p-3.5">
            <MapPin
              className="mt-0.5 size-4 shrink-0 text-[#fc8019]"
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold text-[var(--store-ink)]">
                Location
              </div>
              <div className="text-[12px] text-[var(--store-muted)]">
                {restaurant.address}
              </div>
            </div>
            <a
              href={mapHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[var(--store-divider)] bg-card px-2.5 text-[11px] font-bold tracking-[0.08em] uppercase"
            >
              Directions
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] p-3.5">
            <Phone className="size-4 shrink-0 text-[#fc8019]" aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold text-[var(--store-ink)]">
                Call restaurant
              </div>
              <div className="text-[12px] text-[var(--store-muted)]">
                {restaurant.phone}
              </div>
            </div>
            <a
              href={`tel:${restaurant.phone.replace(/[^+\d]/g, "")}`}
              className="inline-flex h-9 shrink-0 items-center rounded-lg border border-[var(--store-divider)] bg-card px-3 text-[11px] font-bold tracking-[0.08em] uppercase"
            >
              Call
            </a>
          </div>

          <div className="rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] p-3.5">
            <div className="mb-2 flex items-center gap-2 text-[13px] font-bold text-[var(--store-ink)]">
              <Share2 className="size-4 text-[#fc8019]" aria-hidden />
              Follow us
            </div>
            <div className="flex flex-wrap gap-2">
              {restaurant.socials.map((social) => (
                <a
                  key={social.id}
                  href={social.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--store-divider)] bg-card px-3 text-[11px] font-bold"
                >
                  {social.label}
                  <ExternalLink
                    className="size-3.5 text-[var(--store-muted)]"
                    aria-hidden
                  />
                </a>
              ))}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
