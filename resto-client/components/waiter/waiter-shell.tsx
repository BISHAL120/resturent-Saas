"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { BellRing, LayoutGrid } from "lucide-react"

import { cn } from "@/lib/utils"

import { useNewRequestCount } from "./queries/requests"
import { chipClasses } from "./ui"
import { WaiterCallDialog } from "./waiter-call-dialog"

const TABS = [
  { href: "/waiter", label: "Floor", icon: LayoutGrid },
  { href: "/waiter/requests", label: "Requests", icon: BellRing },
] as const

/**
 * Waiter section frame — Swiggy scope.
 *
 * The `.waiter-scope` wrapper re-themes the whole waiter area to Swiggy
 * orange; admin/manager/kitchen keep the mint Elera palette.
 *
 * - ≥sm: inline chip sub-nav under the role shell header.
 * - <sm: fixed bottom tab bar in the thumb zone; hidden inside the table
 *   workspace because that route has its own floating action bar.
 */
export function WaiterShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const newRequests = useNewRequestCount()
  const onTableWorkspace = pathname?.includes("/waiter/table/") ?? false

  const isActive = (href: string) =>
    href === "/waiter" ? pathname === href : (pathname?.startsWith(href) ?? false)

  return (
    <div className={cn("waiter-scope", !onTableWorkspace && "pb-[76px] sm:pb-0")}>
      {/* Inline sub-nav (≥sm) */}
      <nav
        aria-label="Waiter sections"
        className="mb-5 hidden items-center gap-2 sm:flex"
      >
        {TABS.map((tab) => {
          const active = isActive(tab.href)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={chipClasses(active, "h-9 px-4")}
            >
              <tab.icon className="size-4" aria-hidden />
              {tab.label}
              {tab.href === "/waiter/requests" && newRequests > 0 && (
                <span
                  className={cn(
                    "grid min-w-4 place-items-center rounded-full px-1 py-0.5 text-[10px] font-bold tabular-nums",
                    active ? "bg-white/25 text-white" : "bg-[#fc8019] text-white",
                  )}
                >
                  {newRequests}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {children}

      <WaiterCallDialog />

      {/* Bottom tab bar (<sm) */}
      {!onTableWorkspace && (
        <nav
          aria-label="Waiter sections"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--waiter-divider)] bg-card/95 backdrop-blur supports-backdrop-filter:bg-card/80 sm:hidden"
        >
          <div className="grid grid-cols-2 pb-[env(safe-area-inset-bottom)]">
            {TABS.map((tab) => {
              const active = isActive(tab.href)
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-14 flex-col items-center justify-center gap-1 text-[10px] font-semibold tracking-wide",
                    active
                      ? "text-[#fc8019]"
                      : "text-[var(--waiter-muted)] hover:text-[var(--waiter-ink)]",
                  )}
                >
                  <span className="relative">
                    <tab.icon className="size-5" aria-hidden />
                    {tab.href === "/waiter/requests" && newRequests > 0 && (
                      <span className="absolute -top-1.5 -right-2 grid min-w-4 place-items-center rounded-full bg-[#fc8019] px-1 py-0.5 text-[9px] font-bold text-white">
                        {newRequests}
                      </span>
                    )}
                  </span>
                  {tab.label}
                </Link>
              )
            })}
          </div>
        </nav>
      )}
    </div>
  )
}
