"use client"

import * as React from "react"
import { Camera, Clock, Navigation, Phone, ThumbsUp, Wifi } from "lucide-react"

import { useStorefrontRestaurant } from "@/components/storefront/queries/storefront"

import { InfoSheet } from "../common/info-sheet"
import { WifiSheet } from "../common/wifi-sheet"

/** Quick actions row (spec §9) — monochrome icons on neutral circles. */
export function QuickActions() {
  const restaurant = useStorefrontRestaurant()
  const [wifiOpen, setWifiOpen] = React.useState(false)
  const [infoOpen, setInfoOpen] = React.useState(false)

  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    restaurant.mapQuery
  )}`
  const social = (id: string) =>
    restaurant.socials.find((entry) => entry.id === id)?.href ?? "#"

  const actions = [
    {
      id: "instagram",
      label: "Instagram",
      icon: <Camera className="size-5" aria-hidden />,
      href: social("instagram"),
    },
    {
      id: "facebook",
      label: "Facebook",
      icon: <ThumbsUp className="size-5" aria-hidden />,
      href: social("facebook"),
    },
    {
      id: "wifi",
      label: "Wi-Fi",
      icon: <Wifi className="size-5" aria-hidden />,
      onClick: () => setWifiOpen(true),
    },
    {
      id: "directions",
      label: "Directions",
      icon: <Navigation className="size-5" aria-hidden />,
      href: mapsHref,
    },
    {
      id: "call",
      label: "Call",
      icon: <Phone className="size-5" aria-hidden />,
      href: `tel:${restaurant.phone.replace(/[^+\d]/g, "")}`,
    },
    {
      id: "hours",
      label: "Hours",
      icon: <Clock className="size-5" aria-hidden />,
      onClick: () => setInfoOpen(true),
    },
  ]

  return (
    <section className="pt-5">
      <div className="-mx-4 no-scrollbar flex gap-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {actions.map((action) => {
          const inner = (
            <>
              <span className="grid size-12 place-items-center rounded-full bg-[#F6F6F6] text-[var(--foreground)] transition-colors group-hover:bg-[var(--store8-surface-deep)]">
                {action.icon}
              </span>
              <span className="text-[11px] font-medium text-[var(--store8-text-secondary)]">
                {action.label}
              </span>
            </>
          )
          return action.href ? (
            <a
              key={action.id}
              href={action.href}
              target={action.href.startsWith("http") ? "_blank" : undefined}
              rel={action.href.startsWith("http") ? "noreferrer" : undefined}
              className="group flex min-w-[64px] shrink-0 flex-col items-center gap-1.5"
            >
              {inner}
            </a>
          ) : (
            <button
              key={action.id}
              type="button"
              onClick={action.onClick}
              className="group flex min-w-[64px] shrink-0 flex-col items-center gap-1.5"
            >
              {inner}
            </button>
          )
        })}
      </div>

      <WifiSheet open={wifiOpen} onOpenChange={setWifiOpen} />
      <InfoSheet open={infoOpen} onOpenChange={setInfoOpen} />
    </section>
  )
}
