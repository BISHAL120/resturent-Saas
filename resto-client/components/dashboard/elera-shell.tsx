/**
 * Elera-style preview shell.
 *
 * THEME C — *Elera Soft*.
 * Floating rounded cards on a white canvas. Mint-green primary. Soft pastel
 * chart accents. System-ui typography. Square tinted icon tiles inside
 * rounded containers. Rounded sidebar with a pill-shaped active state.
 *
 * Distinct from Citrine (cream, hairline, serif) and Northwind (graphite,
 * filled blocks, dark sidebar). Uses plenty of `rounded-2xl` cards,
 * drop shadows, and gray-100/200 borders instead of color-mix hairlines.
 *
 * Like the other previews, the *outer* page applies CSS variable tokens
 * via inline style. This file uses those tokens (--background, --card,
 * --primary, --accent-*, etc.) but visually dominates them.
 */
"use client"

import * as React from "react"

import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet"

import { cn } from "@/lib/utils"

// ────────────────────────────────────────────────────────────────────────
// SHELL
// ────────────────────────────────────────────────────────────────────────

type NavItem = {
  label: string
  section?: string
  active?: boolean
  disabled?: boolean
  badge?: string | number
  href?: string
}

export function EleraShell({
  brand,
  nav,
  user,
  themeLabel,
  pageTitle,
  pageSubtitle,
  searchPlaceholder,
  topRightSlot,
  showPreviewBadge = false,
  collapsibleSidebar = false,
  onNavigate,
  children,
}: {
  brand: string
  nav: NavItem[]
  user: { name: string; email: string }
  themeLabel?: string
  pageTitle?: string
  pageSubtitle?: string
  searchPlaceholder?: string
  topRightSlot?: React.ReactNode
  /** When false (default in production), the demo badge is hidden. */
  showPreviewBadge?: boolean
  /** Below-lg the sidebar collapses into a drawer (mobile/tablet support). */
  collapsibleSidebar?: boolean
  /** Optional click handler — production passes a router push. */
  onNavigate?: (label: string, href?: string) => void
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* ── SIDEBAR ────────────────────────────────────────────────── */}
      <aside
        className={cn(
          "w-[220px] shrink-0 flex-col bg-card border-r border-border",
          collapsibleSidebar ? "hidden lg:flex" : "flex",
        )}
      >
        {/* Brand */}
        <div className="px-5 py-5 flex items-center gap-2.5">
          <div className="size-7 rounded-lg bg-primary grid place-items-center">
            <svg
              className="size-4 text-primary-foreground"
              viewBox="0 0 16 16"
              fill="currentColor"
              aria-hidden
            >
              <circle cx="3" cy="3" r="1.6" />
              <circle cx="13" cy="3" r="1.6" />
              <circle cx="8" cy="8" r="1.6" />
              <circle cx="3" cy="13" r="1.6" />
              <circle cx="13" cy="13" r="1.6" />
            </svg>
          </div>
          <div className="text-[16px] font-semibold tracking-tight">
            {brand}
          </div>
          <svg
            className="size-3.5 text-muted-foreground ml-1"
            viewBox="0 0 16 16"
            fill="currentColor"
            aria-hidden
          >
            <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" />
          </svg>
        </div>

        {/* Nav */}
        <nav className="mt-3 flex-1 px-3 overflow-y-auto">
          {(() => {
            const groups: { section?: string; items: NavItem[] }[] = []
            nav.forEach((item) => {
              const last = groups[groups.length - 1]
              if (!last || last.section !== item.section) {
                groups.push({ section: item.section, items: [item] })
              } else {
                last.items.push(item)
              }
            })
            return groups.map((g, gi) => (
              <div key={g.section ?? `_g${gi}`} className="mb-5">
                {g.section && (
                  <div className="px-2 mb-2 text-[11px] text-muted-foreground font-medium">
                    {g.section}
                  </div>
                )}
                <div className="space-y-0.5">
                  {g.items.map((it) => (
                    <button
                      key={it.label}
                      type="button"
                      disabled={it.disabled}
                      onClick={() => onNavigate?.(it.label, it.href)}
                      className={cn(
                        "w-full text-left px-2.5 py-2 text-[13px] rounded-lg flex items-center gap-2.5 transition-colors",
                        it.active
                          ? "bg-primary text-primary-foreground font-medium"
                          : it.disabled
                            ? "text-muted-foreground/50 cursor-not-allowed"
                            : "text-foreground hover:bg-muted",
                      )}
                    >
                      <NavIcon
                        name={it.label}
                        active={!!it.active}
                      />
                      <span className="flex-1 truncate">{it.label}</span>
                      {it.badge !== undefined && (
                        <span
                          className={cn(
                            "text-[10px] px-1.5 py-0.5 rounded-md font-medium",
                            it.active
                              ? "bg-primary-foreground/20 text-primary-foreground"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          {it.badge}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))
          })()}
        </nav>

        {/* User */}
        <div className="border-t border-border p-3 flex items-center gap-2.5">
          <div className="size-8 rounded-full bg-gradient-to-br from-pink-300 to-rose-400 grid place-items-center text-[11px] font-medium text-white">
            {user.name.slice(0, 1)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[12px] truncate font-medium">{user.name}</div>
            <div className="text-[10px] text-muted-foreground truncate">
              {user.email}
            </div>
          </div>
        </div>
      </aside>

      {/* ── MAIN ──────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 bg-background">
        {/* Top bar */}
        <header className="h-16 px-8 flex items-center justify-between bg-background">
          <div className="flex items-center gap-3">
            {collapsibleSidebar && (
              <MobileNavTrigger brand={brand} nav={nav} onNavigate={onNavigate} />
            )}
            {pageTitle && (
              <h1 className="text-[19px] font-semibold tracking-tight">
                {pageTitle}
              </h1>
            )}
            {pageSubtitle && (
              <span className="text-[12px] text-muted-foreground">
                {pageSubtitle}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {searchPlaceholder !== undefined && (
              <div className="relative">
                <input
                  readOnly
                  placeholder={searchPlaceholder}
                  className="h-9 w-72 pl-9 pr-12 rounded-full bg-card border border-border text-[13px] text-foreground placeholder:text-muted-foreground outline-none"
                />
                <svg
                  className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden
                >
                  <circle cx="7" cy="7" r="4.5" />
                  <path d="m13 13-2.5-2.5" strokeLinecap="round" />
                </svg>
                <kbd className="absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground border border-border">
                  ⌘K
                </kbd>
              </div>
            )}
            <button
              aria-label="Apps"
              className="size-9 rounded-lg bg-card border border-border grid place-items-center text-muted-foreground hover:text-foreground"
            >
              <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden>
                <rect x="2" y="2" width="4" height="4" rx="1" />
                <rect x="10" y="2" width="4" height="4" rx="1" />
                <rect x="2" y="10" width="4" height="4" rx="1" />
                <rect x="10" y="10" width="4" height="4" rx="1" />
              </svg>
            </button>
            <button
              aria-label="Notifications"
              className="size-9 rounded-lg bg-card border border-border grid place-items-center text-muted-foreground hover:text-foreground relative"
            >
              <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <path d="M8 2c-2.5 0-4.5 2-4.5 4.5 0 1.6-.5 3-1.5 4h12c-1-1-1.5-2.4-1.5-4C12.5 4 10.5 2 8 2z" />
                <path d="M6.5 13.5c.3.9 1 1.5 1.5 1.5s1.2-.6 1.5-1.5" />
              </svg>
              <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-destructive" />
            </button>
            {topRightSlot}
            <div className="size-9 rounded-full bg-gradient-to-br from-pink-300 to-rose-400 grid place-items-center text-[11px] font-medium text-white ml-1">
              {user.name.slice(0, 1)}
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-8 pb-10">{children}</div>
      </main>

      {/* Theme label (preview only) */}
      {showPreviewBadge && themeLabel && (
        <div className="fixed bottom-3 right-3 z-50 text-[11px] px-3 py-1.5 rounded-full bg-foreground text-background font-medium shadow-lg">
          preview · {themeLabel}
        </div>
      )}
    </div>
  )
}

/** Below-lg navigation drawer for collapsible shells (manager, tablet use). */
function MobileNavTrigger({
  brand,
  nav,
  onNavigate,
}: {
  brand: string
  nav: NavItem[]
  onNavigate?: (label: string, href?: string) => void
}) {
  const [open, setOpen] = React.useState(false)

  const groups = React.useMemo(() => {
    const out: { section?: string; items: NavItem[] }[] = []
    nav.forEach((item) => {
      const last = out[out.length - 1]
      if (!last || last.section !== item.section) {
        out.push({ section: item.section, items: [item] })
      } else {
        last.items.push(item)
      }
    })
    return out
  }, [nav])

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Open navigation"
          className="lg:hidden grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-muted-foreground"
        >
          <svg
            viewBox="0 0 16 16"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden
          >
            <path d="M2 4h12M2 8h12M2 12h12" strokeLinecap="round" />
          </svg>
        </button>
      </SheetTrigger>
      <SheetContent side="left" className="w-[260px] p-0">
        <div className="px-5 py-5 text-[16px] font-semibold tracking-tight">
          {brand}
        </div>
        <nav className="overflow-y-auto px-3 pb-6">
          {groups.map((group, index) => (
            <div key={group.section ?? `_g${index}`} className="mb-4">
              {group.section && (
                <div className="mb-1.5 px-2 text-[11px] font-medium text-muted-foreground">
                  {group.section}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      onNavigate?.(item.label, item.href)
                    }}
                    className={cn(
                      "w-full rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors",
                      item.active
                        ? "bg-primary font-medium text-primary-foreground"
                        : "text-foreground hover:bg-muted",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  )
}

// Tiny inline SVG icon set so we don't pull in lucide for previews.
function NavIcon({ name, active }: { name: string; active: boolean }) {
  const c = active ? "text-primary-foreground" : "text-muted-foreground"
  const cls = cn("size-4 shrink-0", c)
  switch (name) {
    case "Dashboard":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M2 6 8 2l6 4v8H2z" />
          <path d="M7 14V9h2v5" />
        </svg>
      )
    case "Patient Flow":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M2 4h12M2 8h12M2 12h12" />
          <circle cx="5" cy="4" r="1" fill="currentColor" />
          <circle cx="11" cy="8" r="1" fill="currentColor" />
          <circle cx="6" cy="12" r="1" fill="currentColor" />
        </svg>
      )
    case "Scheduling":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <rect x="2" y="3" width="12" height="11" rx="1.5" />
          <path d="M2 6h12M5 1.5v3M11 1.5v3" />
        </svg>
      )
    case "Message":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M2 4c0-.6.4-1 1-1h10c.6 0 1 .4 1 1v6c0 .6-.4 1-1 1H7l-3 3v-3H3c-.6 0-1-.4-1-1z" />
        </svg>
      )
    case "Elera AI":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="8" cy="8" r="6" />
          <path d="M6 8c0-1 .9-2 2-2s2 .9 2 2-.9 2-2 2" />
          <circle cx="9" cy="6.5" r=".5" fill="currentColor" />
        </svg>
      )
    case "Patients":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="8" cy="5" r="2.5" />
          <path d="M3 14c0-2.5 2.2-4.5 5-4.5s5 2 5 4.5" />
        </svg>
      )
    case "Pharmacy & Labs":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M6 2h4v3l2.5 6.5c.4 1-.3 2.5-1.5 2.5H5c-1.2 0-1.9-1.5-1.5-2.5L6 5z" />
        </svg>
      )
    case "Billing & Claims":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <rect x="2" y="3" width="12" height="10" rx="1.5" />
          <path d="M5 7h6M5 10h4" />
        </svg>
      )
    case "Reports":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="8" cy="8" r="6" />
          <path d="M11 8a3 3 0 1 1-6 0" />
        </svg>
      )
    case "Staff":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="8" cy="6" r="2" />
          <path d="M4 13c0-2 1.8-3.5 4-3.5s4 1.5 4 3.5" />
          <circle cx="13" cy="3.5" r="1" />
        </svg>
      )
    case "Pro":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="currentColor" aria-hidden>
          <path d="m8 1 2 5 5 .5-3.8 3.4L12 15l-4-2.5L4 15l.8-5.1L1 6.5 6 6z" />
        </svg>
      )
    case "Help":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="8" cy="8" r="6" />
          <path d="M6 6a2 2 0 1 1 3 1.7c-.6.4-1 .7-1 1.3v.5M8 12v.5" />
        </svg>
      )
    case "Settings":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="8" cy="8" r="2" />
          <path d="m8 1.5 1 1.8 2-.5.5 2 1.8 1-.8 1.9 1.3 1.5-1.5 1.3.8 1.9-1.8 1-.5 2-2-.5L8 14.5l-1-1.8-2 .5-.5-2-1.8-1 .8-1.9L1.5 8l1.5-1.3-.8-1.9 1.8-1 .5-2 2 .5z" />
        </svg>
      )
    // Restaurant-nav mappings (Citrine/Northwind reused)
    case "Overview":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <rect x="2" y="2" width="5" height="5" rx="1" />
          <rect x="9" y="2" width="5" height="5" rx="1" />
          <rect x="2" y="9" width="5" height="5" rx="1" />
          <rect x="9" y="9" width="5" height="5" rx="1" />
        </svg>
      )
    case "Orders":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M2 4h12l-1 9H3z" />
          <path d="M5 4V2.5h6V4" />
        </svg>
      )
    case "Kitchen":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M3 6h10M5 6V3h6v3M3 6v8h10V6M7 9h2" />
        </svg>
      )
    case "Tables":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <rect x="2" y="3" width="12" height="8" rx="1" />
          <path d="M5 13v1.5M11 13v1.5" />
        </svg>
      )
    case "Menu":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M3 4h10M3 8h10M3 12h6" />
        </svg>
      )
    case "Customers":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="6" cy="6" r="2.5" />
          <circle cx="11" cy="7" r="2" />
          <path d="M2 14c0-2.2 2-4 4-4s4 1.8 4 4" />
          <path d="M9 14c0-1.5 1.4-3 3-3s3 1.5 3 3" />
        </svg>
      )
    case "Employees":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="8" cy="6" r="2.5" />
          <path d="M3 14c0-2.2 2.2-4 5-4s5 1.8 5 4" />
        </svg>
      )
    case "Finance":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M2 11l3-3 3 2 5-5" />
          <circle cx="13" cy="5" r="1.2" fill="currentColor" />
        </svg>
      )
    case "Inventory":
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M2 5l6-2.5L14 5v6L8 13.5 2 11z" />
          <path d="M8 2.5v11M2 5l6 2.5L14 5" />
        </svg>
      )
    default:
      return <span className={cn("size-1.5 rounded-full", c)} />
  }
}

// ────────────────────────────────────────────────────────────────────────
// CARD — the Elera primitive
// ────────────────────────────────────────────────────────────────────────

export function EleraCard({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-card border border-border shadow-[0_1px_2px_rgba(0,0,0,0.04)]",
        className,
      )}
    >
      {children}
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────
// TILE ICON — small rounded square with tinted background
// ────────────────────────────────────────────────────────────────────────

export function TileIcon({
  tone,
  children,
  size = 36,
}: {
  tone: "default" | "muted" | "primary" | "warning" | "destructive" | "info"
  children: React.ReactNode
  size?: number
}) {
  const bg =
    tone === "muted"
      ? "bg-muted text-muted-foreground"
      : tone === "primary"
        ? "bg-primary/15 text-primary"
        : tone === "warning"
          ? "bg-warning/15 text-warning"
          : tone === "destructive"
            ? "bg-destructive/15 text-destructive"
            : tone === "info"
              ? "bg-info/15 text-info"
              : "bg-muted text-foreground"
  return (
    <div
      className={cn(
        "rounded-xl grid place-items-center",
        bg,
      )}
      style={{ width: size, height: size }}
    >
      {children}
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────
// STATUS — light tinted pill (Elera treatment)
// ────────────────────────────────────────────────────────────────────────

export function EleraPill({
  tone,
  children,
}: {
  tone: "neutral" | "success" | "warning" | "destructive" | "info"
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center text-[11px] px-2.5 py-0.5 rounded-full font-medium",
        tone === "neutral" && "bg-muted text-muted-foreground",
        tone === "success" && "bg-primary/15 text-primary",
        tone === "warning" && "bg-warning/15 text-warning",
        tone === "destructive" && "bg-destructive/15 text-destructive",
        tone === "info" && "bg-info/15 text-info",
      )}
    >
      {children}
    </span>
  )
}

// ────────────────────────────────────────────────────────────────────────
// SMALL ICON for KPI tiles
// ────────────────────────────────────────────────────────────────────────

export function Money({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("size-4", className)} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <circle cx="8" cy="8" r="6" />
      <path d="M5.5 8h5M8 5.5v5" />
    </svg>
  )
}

export function PinIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("size-4", className)} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M8 14s5-4 5-8a5 5 0 0 0-10 0c0 4 5 8 5 8z" />
      <circle cx="8" cy="6" r="1.5" />
    </svg>
  )
}

export function UsersIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("size-4", className)} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <circle cx="8" cy="6" r="2.5" />
      <path d="M3 13c0-2 2.2-3.5 5-3.5s5 1.5 5 3.5" />
    </svg>
  )
}

export function StethIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("size-4", className)} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M4 2v4a3 3 0 0 0 6 0V2M4 2h2M8 2h2" />
      <circle cx="11" cy="11" r="2" />
      <path d="M7 9v1.5a3 3 0 0 0 3 3" />
    </svg>
  )
}

export function SyringeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("size-4", className)} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M9 2l5 5-2 2-5-5z" />
      <path d="M7 4 4 7l3 3 3-3" />
      <path d="M4 13c.5.5 1.5.5 2 0" />
    </svg>
  )
}

export function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("size-4", className)} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <rect x="2" y="3" width="12" height="11" rx="1.5" />
      <path d="M2 6h12M5 1.5v3M11 1.5v3" />
    </svg>
  )
}

export function ChartIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("size-4", className)} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M2 11l3-3 3 2 5-5" />
      <circle cx="13" cy="5" r="1" fill="currentColor" />
    </svg>
  )
}

export function TaskIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("size-4", className)} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <circle cx="8" cy="8" r="5" />
      <path d="M11 8a3 3 0 1 1-6 0" strokeWidth="2.5" />
    </svg>
  )
}
