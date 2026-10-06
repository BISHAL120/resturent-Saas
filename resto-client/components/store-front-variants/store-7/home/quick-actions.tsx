"use client"

import * as React from "react"
import {
  Camera,
  Clock,
  Globe,
  Music2,
  Navigation,
  Phone,
  ThumbsUp,
  Wifi,
} from "lucide-react"

import { useStorefrontRestaurant } from "@/components/storefront/queries/storefront"
import { useLocale } from "@/lib/storefront/state"
import { InfoSheet } from "../common/info-sheet"
import { WifiSheet } from "../common/wifi-sheet"

/** "At your service" action grid — contact, social, Wi-Fi and directions. */
export function QuickActions() {
  const restaurant = useStorefrontRestaurant()
  const { t } = useLocale()
  const [wifiOpen, setWifiOpen] = React.useState(false)
  const [infoOpen, setInfoOpen] = React.useState(false)

  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    restaurant.mapQuery
  )}`

  const social = (id: string) =>
    restaurant.socials.find((s) => s.id === id)?.href ?? "#"

  const actions = [
    {
      id: "google",
      label: "Google",
      icon: <Globe className="size-[18px]" aria-hidden />,
      href: mapsHref,
      external: true,
    },
    {
      id: "facebook",
      label: "Facebook",
      icon: <ThumbsUp className="size-[18px]" aria-hidden />,
      href: social("facebook"),
      external: true,
    },
    {
      id: "instagram",
      label: "Instagram",
      icon: <Camera className="size-[18px]" aria-hidden />,
      href: social("instagram"),
      external: true,
    },
    {
      id: "tiktok",
      label: "TikTok",
      icon: <Music2 className="size-[18px]" aria-hidden />,
      href: social("tiktok"),
      external: true,
    },
    {
      id: "wifi",
      label: "Wi-Fi",
      icon: <Wifi className="size-[18px]" aria-hidden />,
      onClick: () => setWifiOpen(true),
    },
    {
      id: "directions",
      label: "Directions",
      icon: <Navigation className="size-[18px]" aria-hidden />,
      href: mapsHref,
      external: true,
    },
    {
      id: "call",
      label: "Call",
      icon: <Phone className="size-[18px]" aria-hidden />,
      href: `tel:${restaurant.phone.replace(/[^+\d]/g, "")}`,
    },
    {
      id: "hours",
      label: "Hours",
      icon: <Clock className="size-[18px]" aria-hidden />,
      onClick: () => setInfoOpen(true),
    },
  ]

  return (
    <section className="space-y-2.5">
      <h2 className="text-[13px] font-extrabold tracking-[0.08em] text-[var(--store-muted)] uppercase">
        {t("home.quickActions")}
      </h2>
      <div className="grid grid-cols-4 gap-2">
        {actions.map((action) =>
          action.href ? (
            <a
              key={action.id}
              href={action.href}
              target={action.external ? "_blank" : undefined}
              rel={action.external ? "noreferrer" : undefined}
              className="flex min-h-[74px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--store-divider)] bg-card p-2 text-center transition-colors hover:border-[#fc8019]/50"
            >
              <span className="grid size-9 place-items-center rounded-full bg-[var(--store-surface)] text-[var(--store-ink)]">
                {action.icon}
              </span>
              <span className="text-[10.5px] font-semibold text-[var(--store-muted)]">
                {action.label}
              </span>
            </a>
          ) : (
            <button
              key={action.id}
              type="button"
              onClick={action.onClick}
              className="flex min-h-[74px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--store-divider)] bg-card p-2 text-center transition-colors hover:border-[#fc8019]/50"
            >
              <span className="grid size-9 place-items-center rounded-full bg-[var(--store-surface)] text-[var(--store-ink)]">
                {action.icon}
              </span>
              <span className="text-[10.5px] font-semibold text-[var(--store-muted)]">
                {action.label}
              </span>
            </button>
          )
        )}
      </div>

      <WifiSheet open={wifiOpen} onOpenChange={setWifiOpen} />
      <InfoSheet open={infoOpen} onOpenChange={setInfoOpen} />
    </section>
  )
}
