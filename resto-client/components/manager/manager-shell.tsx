"use client"

/**
 * ManagerShell — production chrome for /manager/*.
 *
 * Elera visual language (same tokens/typography as the admin dashboard) with
 * manager-phase navigation, a cross-dashboard switcher for multi-role
 * members, theme toggle, account menu and sign-out.
 */
import * as React from "react"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { EleraShell } from "@/components/dashboard/elera-shell"
import { useTheme } from "@/components/theme-provider"
import { useActiveOrg, useSignOut, useUser } from "@/lib/auth-context"
import { ALL_ROLES, contains, dashboardPathFor } from "@/lib/rbac"
import { cn } from "@/lib/utils"

import { getManagerNavForPathname, managerHrefFor } from "./nav-config"

export function ManagerShell({
  tenantName,
  user,
  userRoles,
  children,
}: {
  tenantName: string
  user: { name: string; email: string }
  userRoles: string[]
  children: React.ReactNode
}) {
  const pathname = usePathname() ?? ""
  const router = useRouter()
  const signOut = useSignOut()
  const sessionUser = useUser()
  const activeOrg = useActiveOrg()
  const { resolvedTheme, setTheme } = useTheme()

  const { nav, activeLabel } = React.useMemo(
    () => getManagerNavForPathname(pathname),
    [pathname]
  )

  const name = sessionUser?.name || user.name || user.email.split("@")[0]
  const email = sessionUser?.email || user.email
  const initials = (name || "?")
    .split(/\s+|@/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")

  function handleNavigate(label: string, href?: string) {
    const target = href ?? managerHrefFor(label)
    if (!target || target === pathname) return
    router.push(target)
  }

  const switchableRoles = ALL_ROLES.filter((role) => contains(userRoles, role))

  return (
    <EleraShell
      brand={tenantName}
      nav={nav}
      user={{ name, email }}
      pageTitle={activeLabel}
      pageSubtitle={activeOrg?.name ? `Manager · ${activeOrg.name}` : "Manager"}
      searchPlaceholder="Search orders, tables, guests…"
      collapsibleSidebar
      topRightSlot={
        <>
          <ThemeToggle
            resolved={resolvedTheme ?? "light"}
            onToggle={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          />
          {switchableRoles.length > 1 && (
            <DropdownMenu>
              <DropdownMenuTrigger
                className={cn(
                  "h-9 rounded-lg border border-border bg-card px-3 text-[12px] font-medium",
                  "text-muted-foreground hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                )}
              >
                Switch dashboard
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 rounded-xl">
                <DropdownMenuLabel className="text-[11px] text-muted-foreground">
                  Your dashboards
                </DropdownMenuLabel>
                {switchableRoles.map((role) => (
                  <DropdownMenuItem key={role} asChild>
                    <Link href={dashboardPathFor(role)}>
                      {role}
                      {role === "Manager" && (
                        <span className="ml-auto text-[10px] text-muted-foreground">
                          current
                        </span>
                      )}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <AccountMenu
            name={name}
            email={email}
            initials={initials}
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
      className="grid size-9 place-items-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
    >
      {isDark ? (
        <svg
          viewBox="0 0 16 16"
          className="size-4"
          fill="currentColor"
          aria-hidden
        >
          <path d="M13 9.5A5 5 0 0 1 6.5 3 5 5 0 1 0 13 9.5z" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 16 16"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden
        >
          <circle cx="8" cy="8" r="3" />
          <path
            d="M8 1.5v2M8 12.5v2M14.5 8h-2M3.5 8h-2M12.95 3.05l-1.4 1.4M4.45 11.55l-1.4 1.4M12.95 12.95l-1.4-1.4M4.45 4.45l-1.4-1.4"
            strokeLinecap="round"
          />
        </svg>
      )}
    </button>
  )
}

function AccountMenu({
  name,
  email,
  initials,
  onSignOut,
}: {
  name: string
  email: string
  initials: string
  onSignOut: () => Promise<void>
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "ml-1 grid size-9 place-items-center rounded-full text-[11px] font-medium text-white",
          "bg-gradient-to-br from-pink-300 to-rose-400",
          "ring-1 ring-border focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        )}
        aria-label="Account menu"
      >
        {initials || "?"}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-xl">
        <DropdownMenuLabel>
          <div className="font-medium text-foreground">{name}</div>
          <div className="truncate text-[11px] text-muted-foreground">
            {email}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault()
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
