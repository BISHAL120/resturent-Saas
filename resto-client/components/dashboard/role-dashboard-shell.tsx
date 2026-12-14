"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { authClient } from "@/lib/auth-client"
import { ALL_ROLES, dashboardPathFor, type RoleName, contains } from "@/lib/rbac"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { NotificationBell } from "@/components/staff/notification-bell"

interface RoleDashboardShellProps {
  currentRole: RoleName
  tenantName: string
  tenantSlug: string
  user: {
    name: string
    email: string
  }
  userRoles: string[]
  children: React.ReactNode
}

export function RoleDashboardShell({
  currentRole,
  tenantName,
  user,
  userRoles,
  children,
}: RoleDashboardShellProps) {
  const pathname = usePathname()
  const [signingOut, setSigningOut] = React.useState(false)

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await authClient.signOut()
    } finally {
      window.location.href = "/login"
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-md px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href={`/admin`} className="flex items-center gap-2.5 font-semibold text-[15px] tracking-tight">
            <div className="size-7 rounded-lg bg-primary text-primary-foreground grid place-items-center font-bold text-xs shadow-sm">
              {tenantName.slice(0, 1).toUpperCase()}
            </div>
            <span>{tenantName}</span>
          </Link>

          <span className="text-muted-foreground/40 font-light">/</span>

          <Badge variant="outline" className="text-xs px-2.5 py-0.5 font-medium bg-muted/50 border-border">
            {currentRole}
          </Badge>

          {/* Quick switcher between roles the user possesses */}
          <nav className="hidden md:flex items-center gap-1.5 ml-4 pl-4 border-l border-border/60">
            {ALL_ROLES.map((role) => {
              // Check if user has this role using contains / array.contains
              const hasAccess = contains(userRoles, role)
              if (!hasAccess) return null
              const path = dashboardPathFor(role)
              const isActive = pathname.startsWith(path)

              return (
                <Link key={role} href={path}>
                  <Button
                    variant={isActive ? "secondary" : "ghost"}
                    size="xs"
                    className={`rounded-md text-xs font-medium ${
                      isActive ? "bg-primary/10 text-primary font-semibold" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {role}
                  </Button>
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <NotificationBell />
          <div className="hidden sm:flex flex-col text-right">
            <span className="text-xs font-medium leading-none">{user.name}</span>
            <span className="text-[11px] text-muted-foreground mt-0.5">{user.email}</span>
          </div>
          <Button
            variant="outline"
            size="xs"
            onClick={handleSignOut}
            disabled={signingOut}
            className="text-xs rounded-lg"
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8">
        {children}
      </main>
    </div>
  )
}
