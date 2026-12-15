/**
 * Sidebar navigation config — single source of truth for the /admin panel.
 *
 * Pages in `app/tenant/[slug]/admin/...` slug here.
 * The DashboardShell reads from `getNavForPathname(pathname)` to set the active item.
 */
import * as React from "react"

export type DashboardNavItem = {
  label: string
  section?: string
  badge?: string | number
  href: string
}

export const DASHBOARD_NAV: DashboardNavItem[] = [
  // Operations
  { label: "Overview", section: "Operations", href: "/admin" },
  { label: "Orders", section: "Operations", href: "/admin/orders" },
  { label: "KDS", section: "Operations", href: "/admin/kds" },
  { label: "Tables", section: "Operations", href: "/admin/tables" },
  {
    label: "Reservations",
    section: "Operations",
    href: "/admin/reservations",
  },

  // Catalog
  { label: "Menu", section: "Catalog", href: "/admin/menu" },

  // Team & Access (Phase 1 Role Management)
  { label: "Staff Roles", section: "Access", href: "/admin/roles" },

  // People
  { label: "Customers", section: "People", href: "/admin/customers" },
  { label: "Reviews", section: "People", href: "/admin/reviews" },
  { label: "Employees", section: "People", href: "/admin/employees" },
  { label: "Shifts", section: "People", href: "/admin/shifts" },

  // Operations / inventory & money
  { label: "Finance", section: "Money", href: "/admin/finance" },
  { label: "Inventory", section: "Money", href: "/admin/inventory" },

  // Insight / system
  { label: "Reports", section: "System", href: "/admin/reports" },
  { label: "Branches", section: "System", href: "/admin/branches" },
  { label: "Offers", section: "System", href: "/admin/offers" },
  { label: "Service Requests", section: "System", href: "/admin/service-requests" },
  { label: "Billing", section: "System", href: "/admin/billing" },
  { label: "Settings", section: "System", href: "/admin/settings" },
]

/**
 * Given the current pathname, return the nav array with the matching
 * item's `active` flag set. Falls back to Overview when no match.
 */
export function getNavForPathname(pathname: string): {
  nav: (typeof DASHBOARD_NAV)[number][]
  activeLabel: string
} {
  let activeLabel = "Overview"
  const items = DASHBOARD_NAV.map((item) => {
    const isExactRoot = item.href === "/admin"
    const matches = isExactRoot
      ? pathname === "/admin" || pathname === "/admin/"
      : pathname === item.href || pathname.startsWith(`${item.href}/`)

    if (matches) activeLabel = item.label
    return matches ? { ...item, active: true } : item
  })

  return { nav: items, activeLabel }
}

export const NAV_BY_LABEL: Record<string, string> = Object.fromEntries(
  DASHBOARD_NAV.map((n) => [n.label, n.href]),
)

export function hrefFor(label: string): string | undefined {
  return NAV_BY_LABEL[label]
}

export function useActiveDashboardItem(pathname: string | null) {
  return React.useMemo(
    () => (pathname ? getNavForPathname(pathname) : { nav: DASHBOARD_NAV, activeLabel: "Overview" }),
    [pathname],
  )
}
