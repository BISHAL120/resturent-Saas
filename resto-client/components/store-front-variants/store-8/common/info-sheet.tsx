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
import { cn } from "@/lib/utils"

/** Restaurant information — hours, location, contact and socials. */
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
        className="store8-scope flex max-h-[88dvh] flex-col gap-0 rounded-t-[24px] border-t-0 p-0 pb-[env(safe-area-inset-bottom)]"
      >
        <SheetHeader className="border-b border-[var(--store8-border-soft)] px-5 pt-5 pb-4 text-left">
          <SheetTitle className="text-[18px] leading-6 font-bold text-[var(--foreground)]">
            Restaurant information
          </SheetTitle>
          <SheetDescription className="text-[13px] text-[var(--store8-text-secondary)]">
            {restaurant.tagline}
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-5 py-4">
          <div className="flex items-start gap-3 rounded-[14px] bg-[var(--store8-surface)] p-3.5">
            <Clock
              className="mt-0.5 size-4 shrink-0 text-[var(--brand)]"
              aria-hidden
            />
            <div>
              <div className="text-[14px] font-semibold text-[var(--foreground)]">
                Opening hours
              </div>
              {restaurant.hours.map((entry) => (
                <div
                  key={entry.days}
                  className="text-[13px] text-[var(--store8-text-secondary)]"
                >
                  {entry.days} · {entry.time}
                </div>
              ))}
              <div
                className={cn(
                  "mt-1 text-[12px] font-medium",
                  restaurant.openStatus === "closed"
                    ? "text-[var(--store8-danger)]"
                    : restaurant.openStatus === "closing_soon"
                      ? "text-[var(--store8-warning)]"
                      : "text-[var(--store8-success)]"
                )}
              >
                {restaurant.openStatus === "closed"
                  ? "Closed"
                  : restaurant.openStatus === "closing_soon"
                    ? `Closing soon · closes ${restaurant.closesAt}`
                    : `Open now · closes ${restaurant.closesAt}`}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-[14px] bg-[var(--store8-surface)] p-3.5">
            <MapPin
              className="mt-0.5 size-4 shrink-0 text-[var(--brand)]"
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold text-[var(--foreground)]">
                Location
              </div>
              <div className="text-[13px] text-[var(--store8-text-secondary)]">
                {restaurant.address}
              </div>
            </div>
            <a
              href={mapHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-[10px] border border-[var(--border)] bg-card px-3 text-[12px] font-semibold"
            >
              Directions
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          </div>

          <div className="flex items-center gap-3 rounded-[14px] bg-[var(--store8-surface)] p-3.5">
            <Phone
              className="size-4 shrink-0 text-[var(--brand)]"
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold text-[var(--foreground)]">
                Call restaurant
              </div>
              <div className="text-[13px] text-[var(--store8-text-secondary)]">
                {restaurant.phone}
              </div>
            </div>
            <a
              href={`tel:${restaurant.phone.replace(/[^+\d]/g, "")}`}
              className="inline-flex h-9 shrink-0 items-center rounded-[10px] border border-[var(--border)] bg-card px-3 text-[12px] font-semibold"
            >
              Call
            </a>
          </div>

          <div className="rounded-[14px] bg-[var(--store8-surface)] p-3.5">
            <div className="mb-2 flex items-center gap-2 text-[14px] font-semibold text-[var(--foreground)]">
              <Share2 className="size-4 text-[var(--brand)]" aria-hidden />
              Follow us
            </div>
            <div className="flex flex-wrap gap-2">
              {restaurant.socials.map((social) => (
                <a
                  key={social.id}
                  href={social.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[var(--border)] bg-card px-3 text-[12px] font-semibold"
                >
                  {social.label}
                </a>
              ))}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
