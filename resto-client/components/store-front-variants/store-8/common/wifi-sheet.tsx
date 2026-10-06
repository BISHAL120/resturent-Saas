"use client"

import * as React from "react"
import { Wifi } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { useStorefrontRestaurant } from "@/components/storefront/queries/storefront"

/** Escape reserved characters per the WIFI: URI grammar. */
function escapeWifi(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1")
}

/**
 * Wi-Fi bottom sheet (spec §10) — network, password and a join QR, with
 * copy-password as the primary action. Demo credentials ship in mock
 * data; the platform plan requires fetching secrets on demand.
 */
export function WifiSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const restaurant = useStorefrontRestaurant()

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(restaurant.wifi.password)
      toast.success("✓ Wi-Fi password copied")
    } catch {
      toast.error("Couldn't copy — please select manually")
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="store8-scope flex max-h-[88dvh] flex-col gap-0 rounded-t-[24px] border-t-0 p-0 pb-[env(safe-area-inset-bottom)]"
      >
        <SheetHeader className="border-b border-[var(--store8-border-soft)] px-5 pt-5 pb-4 text-left">
          <SheetTitle className="flex items-center gap-2 text-[18px] leading-6 font-bold text-[var(--foreground)]">
            <Wifi className="size-5 text-[var(--brand)]" aria-hidden />
            Restaurant Wi-Fi
          </SheetTitle>
          <SheetDescription className="text-[13px] text-[var(--store8-text-secondary)]">
            Free for guests — scan the code or copy the password.
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="flex flex-col items-center gap-3 rounded-[16px] bg-[var(--store8-surface)] p-5">
            <QRCodeSVG
              value={`WIFI:T:WPA;S:${escapeWifi(restaurant.wifi.ssid)};P:${escapeWifi(restaurant.wifi.password)};;`}
              size={200}
              bgColor="transparent"
              fgColor="#181818"
            />
            <p className="text-[12px] text-[var(--store8-text-muted)]">
              Scan with your camera to join automatically
            </p>
          </div>

          <dl className="space-y-2">
            <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--store8-border-soft)] bg-card p-3.5">
              <dt className="text-[13px] text-[var(--store8-text-secondary)]">
                Network
              </dt>
              <dd className="text-[14px] font-semibold text-[var(--foreground)]">
                {restaurant.wifi.ssid}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--store8-border-soft)] bg-card p-3.5">
              <dt className="text-[13px] text-[var(--store8-text-secondary)]">
                Password
              </dt>
              <dd className="font-mono text-[14px] font-semibold text-[var(--foreground)]">
                {restaurant.wifi.password}
              </dd>
            </div>
          </dl>
        </div>

        <div className="border-t border-[var(--store8-border-soft)] px-5 py-4">
          <Button
            className="h-12 w-full rounded-[12px] text-[15px] font-semibold"
            onClick={copyPassword}
          >
            Copy Password
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
