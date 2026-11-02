/**
 * Manager sidebar navigation — Phase 1 destinations only.
 *
 * Per the plan: hide destinations until their phase is usable, so scheduled
 * orders, kitchen stations, reservations, sessions, exceptions, refunds,
 * drawer/closeouts, offers, item detail, team, stock, guests and reports are
 * intentionally absent until their phase lands.
 */

export type ManagerNavItem = {
  label: string
  section?: string
  href: string
  badge?: string | number
  active?: boolean
}

export const MANAGER_NAV: ManagerNavItem[] = [
  { label: "Overview", section: "Service", href: "/manager" },
  { label: "Live orders", section: "Orders", href: "/manager/orders" },
  {
    label: "Order history",
    section: "Orders",
    href: "/manager/orders/history",
  },
  { label: "Kitchen", section: "Kitchen", href: "/manager/kitchen" },
  { label: "Floor", section: "Floor", href: "/manager/floor" },
  {
    label: "Guest calls",
    section: "Guest service",
    href: "/manager/service-requests",
  },
  { label: "Payments", section: "Payments", href: "/manager/payments" },
  { label: "Menu monitor", section: "Menu", href: "/manager/menu" },
  {
    label: "Availability",
    section: "Menu",
    href: "/manager/menu/availability",
  },
  {
    label: "Service controls",
    section: "Operations",
    href: "/manager/operations",
  },
  {
    label: "Activity log",
    section: "Operations",
    href: "/manager/operations/activity-log",
  },
]

/** Longest-prefix match so /menu/availability beats /menu. */
export function getManagerNavForPathname(pathname: string): {
  nav: ManagerNavItem[]
  activeLabel: string
} {
  let activeHref: string | null = null
  for (const item of MANAGER_NAV) {
    const matches =
      item.href === "/manager"
        ? pathname === "/manager" || pathname === "/manager/"
        : pathname === item.href || pathname.startsWith(`${item.href}/`)
    if (!matches) continue
    if (!activeHref || item.href.length > activeHref.length) {
      activeHref = item.href
    }
  }

  const activeLabel =
    MANAGER_NAV.find((item) => item.href === activeHref)?.label ?? "Overview"

  return {
    nav: MANAGER_NAV.map((item) =>
      item.href === activeHref ? { ...item, active: true } : item
    ),
    activeLabel,
  }
}

export function managerHrefFor(label: string): string | undefined {
  return MANAGER_NAV.find((item) => item.label === label)?.href
}
