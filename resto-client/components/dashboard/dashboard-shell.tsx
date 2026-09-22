/**
 * DashboardShell — production wrapper around the Elera visual primitive.
 *
 * - Resolves the active nav item from the current pathname
 * - Wires sign-out + theme toggle + org switcher in the top bar
 * - Hides the demo "preview · Elera" badge (set showPreviewBadge to true
 *   only in previews/demos, never in production routes)
 *
 * Marked as a client component because it reads `usePathname()` for the
 * active item and hooks into client-side `useSignOut()` / `useSwitchOrg()`.
 */
"use client"

import * as React from "react"

import { usePathname, useRouter } from "next/navigation"

import { useTheme } from "../theme-provider"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  EleraCard,
  EleraShell,
  TileIcon,
} from "@/components/dashboard/elera-shell"
import {
  DASHBOARD_NAV,
  hrefFor,
  type DashboardNavItem,
} from "@/components/dashboard/nav-config"
import {
  useActiveOrg,
  useSignOut,
  useSwitchOrg,
  useUser,
} from "@/lib/auth-context"

import { cn } from "@/lib/utils"

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const signOut = useSignOut()
  const user = useUser()
  const activeOrg = useActiveOrg()
  const switchOrg = useSwitchOrg()
  const { resolvedTheme, setTheme } = useTheme()

  const navItems: DashboardNavItem[] = React.useMemo(() => {
    return DASHBOARD_NAV.map((item) => {
      const isExactRoot = item.href === "/dashboard"
      const matches = isExactRoot
        ? pathname === "/dashboard" || pathname === "/dashboard/"
        : pathname === item.href || pathname.startsWith(`${item.href}/`)
      return matches ? { ...item, active: true } : item
    })
  }, [pathname])

  function handleNavigate(label: string, href?: string) {
    const target = href ?? hrefFor(label)
    if (!target) return
    if (target !== pathname) router.push(target)
  }

  // Show first name capitalized in chip
  const name = user?.name ?? user?.email?.split("@")[0] ?? "Guest"
  const initials = (user?.name ?? user?.email ?? "?")
    .split(/\s+|@/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("")

  return (
    <EleraShell
      brand={activeOrg?.name ?? "Saffron & Salt"}
      nav={navItems}
      user={{ name, email: user?.email ?? "" }}
      pageTitle={pageTitleFromPath(pathname)}
      pageSubtitle={activeOrg?.name ? `Active tenant · ${activeOrg.name}` : undefined}
      searchPlaceholder="Search orders, items, guests…"
      topRightSlot={
        <>
          <ThemeToggle
            resolved={resolvedTheme ?? "light"}
            onToggle={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          />
          <UserMenu
            name={name}
            initials={initials}
            email={user?.email ?? ""}
            orgName={activeOrg?.name}
            onSignOut={signOut}
          />
        </>
      }
      onNavigate={handleNavigate}
    >
      {children}
    </EleraShell>
  )
}

// ────────────────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────────────────

function ThemeToggle({
  resolved,
  onToggle,
}: {
  resolved: string
  onToggle: () => void
}) {
  const isDark = resolved === "dark"
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "size-9 rounded-lg bg-card border border-border grid place-items-center",
        "text-muted-foreground hover:text-foreground transition-colors",
      )}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}

function UserMenu({
  name,
  initials,
  email,
  orgName,
  onSignOut,
}: {
  name: string
  initials: string
  email: string
  orgName?: string
  onSignOut: () => Promise<void>
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "size-9 rounded-full ml-1 grid place-items-center text-[11px] font-medium",
          "bg-gradient-to-br from-pink-300 to-rose-400 text-white",
          "ring-1 ring-border focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        )}
        aria-label="Account menu"
      >
        {initials || "?"}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-xl">
        <DropdownMenuLabel>
          <div className="font-medium text-foreground">{name}</div>
          <div className="text-[11px] text-muted-foreground truncate">
            {email}
          </div>
        </DropdownMenuLabel>
        {orgName && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-[11px] text-muted-foreground">
              Tenant · <span className="text-foreground">{orgName}</span>
            </DropdownMenuLabel>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href="/dashboard/settings">Settings</a>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault()
            void onSignOut()
          }}
          className="text-destructive focus:text-destructive"
        >
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// ────────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────────

function pageTitleFromPath(pathname: string | null): string {
  if (!pathname) return "Overview"
  const clean = pathname.replace(/\/+$/, "")
  const segments = clean.split("/").filter(Boolean)
  // /dashboard → Overview
  if (segments.length <= 1) return "Overview"
  // /dashboard/orders → "Today's orders"
  const slug = segments[1]
  return PAGE_TITLES[slug] ?? humanize(slug)
}

const PAGE_TITLES: Record<string, string> = {
  orders: "Today's orders",
  kds: "Kitchen display",
  tables: "Floor plan",
  menu: "Menu editor",
  customers: "Customers",
  employees: "Employees",
  finance: "Finance",
  inventory: "Inventory",
  reports: "Reports",
  offers: "Offers",
  "service-requests": "Service requests",
  settings: "Settings",
}

function humanize(slug: string): string {
  return slug
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ")
}

// ────────────────────────────────────────────────────────────────────────
// Icons (small inline SVGs to avoid lucide dep coupling for 2 icons)
// ────────────────────────────────────────────────────────────────────────

function MoonIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden>
      <path d="M13 9.5A5 5 0 0 1 6.5 3 5 5 0 1 0 13 9.5z" />
    </svg>
  )
}

function SunIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1.5v2M8 12.5v2M14.5 8h-2M3.5 8h-2M12.95 3.05l-1.4 1.4M4.45 11.55l-1.4 1.4M12.95 12.95l-1.4-1.4M4.45 4.45l-1.4-1.4" strokeLinecap="round" />
    </svg>
  )
}

// re-export EleraCard for convenience
export { EleraCard }
