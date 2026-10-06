"use client"

import * as React from "react"
import { Eye, EyeOff, Wifi } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { toast } from "sonner"

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

import { useStorefrontRestaurant } from "@/components/storefront/queries/storefront"

/**
 * Wi-Fi details sheet. Demo-only: the password ships in mock data. The
 * platform plan requires fetching secrets on demand server-side — swap
 * the query when a real endpoint exists.
 */
export function WifiSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const restaurant = useStorefrontRestaurant()
  const [revealed, setRevealed] = React.useState(false)

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(`${label} copied`)
    } catch {
      toast.error("Couldn't copy — please select manually")
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="store-scope flex max-h-[88dvh] flex-col gap-0 rounded-t-3xl border-t-0 p-0 pb-[env(safe-area-inset-bottom)]"
      >
        <SheetHeader className="border-b border-[var(--store-divider)] px-5 pt-5 pb-4 text-left">
          <SheetTitle className="flex items-center gap-2 text-[18px] font-extrabold tracking-tight text-[var(--store-ink)]">
            <Wifi className="size-5 text-[#fc8019]" aria-hidden />
            Guest Wi-Fi
          </SheetTitle>
          <SheetDescription className="text-[12px] text-[var(--store-muted)]">
            Free for dine-in guests. Ask staff if it doesn&apos;t connect.
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-4 px-5 py-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] p-3.5">
            <div className="min-w-0">
              <div className="text-[11px] font-bold tracking-wide text-[var(--store-muted)] uppercase">
                Network
              </div>
              <div className="truncate text-[14px] font-bold text-[var(--store-ink)]">
                {restaurant.wifi.ssid}
              </div>
            </div>
            <button
              type="button"
              onClick={() => copy(restaurant.wifi.ssid, "Network name")}
              className="h-9 shrink-0 rounded-lg border border-[var(--store-divider)] bg-card px-3 text-[11px] font-bold tracking-[0.08em] uppercase"
            >
              Copy
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] p-3.5">
            <div className="min-w-0">
              <div className="text-[11px] font-bold tracking-wide text-[var(--store-muted)] uppercase">
                Password
              </div>
              <div className="truncate font-mono text-[14px] font-bold text-[var(--store-ink)]">
                {revealed ? restaurant.wifi.password : "••••••••"}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-label={revealed ? "Hide password" : "Show password"}
                onClick={() => setRevealed((v) => !v)}
                className="grid size-9 place-items-center rounded-lg border border-[var(--store-divider)] bg-card"
              >
                {revealed ? (
                  <EyeOff className="size-4" aria-hidden />
                ) : (
                  <Eye className="size-4" aria-hidden />
                )}
              </button>
              <button
                type="button"
                onClick={() => copy(restaurant.wifi.password, "Password")}
                className="h-9 rounded-lg border border-[var(--store-divider)] bg-card px-3 text-[11px] font-bold tracking-[0.08em] uppercase"
              >
                Copy
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-[var(--store-divider)] p-4">
            <QRCodeSVG
              value={`WIFI:T:WPA;S:${restaurant.wifi.ssid};P:${restaurant.wifi.password};;`}
              size={140}
              bgColor="transparent"
              fgColor="currentColor"
              className="text-[var(--store-ink)]"
            />
            <p className="text-center text-[11px] text-[var(--store-muted)]">
              Scan with your camera to join automatically.
            </p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
