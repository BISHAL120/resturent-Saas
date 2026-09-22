/**
 * Sidebar navigation config — single source of truth.
 *
 * Pages in `(dashboard)/dashboard/...` slug here; the DashboardShell
 * reads from `getNavForPathname(pathname)` to set the active item.
 *
 * Restaurant-aligned. Icon mappings exist in
 * `components/dashboard/elera-shell.tsx` for these labels:
 *   Overview, Orders, KDS, Tables, Menu, Customers, Employees,
 *   Finance, Inventory, Reports, Settings.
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
  { label: "Overview", section: "Operations", href: "/dashboard" },
  { label: "Orders", section: "Operations", href: "/dashboard/orders" },
  { label: "KDS", section: "Operations", href: "/dashboard/kds" },
  { label: "Tables", section: "Operations", href: "/dashboard/tables" },

  // Catalog
  { label: "Menu", section: "Catalog", href: "/dashboard/menu" },

  // People
  { label: "Customers", section: "People", href: "/dashboard/customers" },
  { label: "Employees", section: "People", href: "/dashboard/employees" },

  // Operations / inventory & money
  { label: "Finance", section: "Money", href: "/dashboard/finance" },
  { label: "Inventory", section: "Money", href: "/dashboard/inventory" },

  // Insight / system
  { label: "Reports", section: "System", href: "/dashboard/reports" },
  { label: "Offers", section: "System", href: "/dashboard/offers" },
  { label: "Service Requests", section: "System", href: "/dashboard/service-requests" },
  { label: "Settings", section: "System", href: "/dashboard/settings" },
]

/**
 * Given the current pathname, return the nav array with the matching
 * item's `active` flag set. Falls back to Overview when no match.
 *
 * Pattern match is prefix-based so `/dashboard/orders/abc` keeps "Orders"
 * active.
 */
export function getNavForPathname(pathname: string): {
  nav: typeof DASHBOARD_NAV[number][]
  activeLabel: string
} {
  let activeLabel = "Overview"
  const items = DASHBOARD_NAV.map((item) => {
    const isExactRoot = item.href === "/dashboard"
    const matches = isExactRoot
      ? pathname === "/dashboard" || pathname === "/dashboard/"
      : pathname === item.href || pathname.startsWith(`${item.href}/`)

    if (matches) activeLabel = item.label
    return matches ? { ...item, active: true } : item
  })

  return { nav: items, activeLabel }
}

/**
 * Resolves the label-to-href map once at module load.
 */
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
