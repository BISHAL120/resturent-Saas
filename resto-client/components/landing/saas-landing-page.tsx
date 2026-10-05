"use client"

import * as React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { PLANS } from "@/lib/plans"

export function SaasLandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-primary/20">
      {/* ── Navigation ──────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-xl bg-primary text-primary-foreground font-black text-base grid place-items-center shadow-sm shadow-primary/25">
              R
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-base tracking-tight leading-none text-foreground">
                RestoOS
              </span>
              <span className="text-[10px] text-muted-foreground font-mono mt-0.5">
                Multi-Tenant Restaurant SaaS
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">
              Workspaces &amp; Roles
            </a>
            <a href="#pricing" className="hover:text-foreground transition-colors">
              Pricing Plans
            </a>
            <Link href="/docs" className="hover:text-foreground transition-colors">
              Interactive Docs
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm" className="rounded-xl text-xs font-semibold">
                Sign In
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm" className="rounded-xl text-xs font-semibold shadow-xs">
                Start Free Trial
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero Section ────────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-20 pb-24 md:pt-28 md:pb-32 px-6">
        {/* Ambient Gradient Glow */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-160 h-90 bg-primary/10 rounded-full blur-[120px] pointer-events-none -z-10" />

        <div className="max-w-4xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-card shadow-xs text-xs font-medium text-foreground">
            <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Next-Gen Multi-Tenant Restaurant Operating System</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-foreground leading-[1.12]">
            One platform. Dedicated workspaces for{" "}
            <span className="text-transparent bg-clip-text bg-linear-to-r from-primary via-emerald-600 to-teal-500">
              every role in your restaurant.
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto font-normal leading-relaxed">
            Instant unique subdomains for every tenant. Separate, role-gated dashboards for
            <strong> Admins, Managers, Waiters, and Kitchen staff</strong>. Backed by session-level security and self-serve subscriptions.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
            <Link href="/register">
              <Button size="lg" className="w-full sm:w-auto h-12 px-8 rounded-2xl text-sm font-semibold shadow-md shadow-primary/20">
                Create Restaurant Workspace →
              </Button>
            </Link>
            <Link href="/login">
              <Button variant="outline" size="lg" className="w-full sm:w-auto h-12 px-8 rounded-2xl text-sm font-medium border-border">
                Sign In to Staff Portal
              </Button>
            </Link>
            <Link href="/store">
              <Button variant="ghost" size="lg" className="w-full sm:w-auto h-12 px-6 rounded-2xl text-sm text-muted-foreground hover:text-foreground">
                View Customer Storefront ↗
              </Button>
            </Link>
          </div>

          <div className="flex items-center justify-center gap-6 pt-6 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <span>✓</span> 14-day free trial
            </div>
            <div className="flex items-center gap-1.5">
              <span>✓</span> No credit card required
            </div>
            <div className="flex items-center gap-1.5">
              <span>✓</span> Multi-role staff assignment
            </div>
          </div>
        </div>
      </section>

      {/* ── 4 Dedicated Role Dashboards ─────────────────────────────── */}
      <section id="features" className="py-20 border-t border-border/80 bg-muted/20 px-6">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <h2 className="text-3xl font-bold tracking-tight text-foreground">
              4 Distinct Dashboards for 4 Core Roles
            </h2>
            <p className="text-muted-foreground text-sm">
              Admins assign permissions via string-array roles. Users hold any combination of roles and effortlessly navigate across their assigned views.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Admin */}
            <div className="p-6 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between hover:border-primary/40 transition-all group">
              <div className="space-y-4">
                <div className="size-12 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 font-bold text-xl grid place-items-center">
                  👑
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg text-foreground">Admin</h3>
                    <Badge variant="outline" className="text-[10px] uppercase font-mono">
                      /admin
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                    Restaurant owners and administrators manage team accounts, toggle staff roles (Manager, Waiter, Kitchen), configure branches, and monitor subscriptions.
                  </p>
                </div>
              </div>
              <div className="pt-6 border-t border-border/60 mt-6">
                <Link href="/admin">
                  <Button variant="ghost" size="xs" className="w-full text-xs text-primary group-hover:bg-primary/5">
                    Open Admin Route →
                  </Button>
                </Link>
              </div>
            </div>

            {/* Manager */}
            <div className="p-6 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between hover:border-primary/40 transition-all group">
              <div className="space-y-4">
                <div className="size-12 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 font-bold text-xl grid place-items-center">
                  📊
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg text-foreground">Manager</h3>
                    <Badge variant="outline" className="text-[10px] uppercase font-mono">
                      /manager
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                    Shift supervisors track dining floor turnover, stock levels, daily sales reports, and customer service inquiries in real time.
                  </p>
                </div>
              </div>
              <div className="pt-6 border-t border-border/60 mt-6">
                <Link href="/manager">
                  <Button variant="ghost" size="xs" className="w-full text-xs text-primary group-hover:bg-primary/5">
                    Open Manager Route →
                  </Button>
                </Link>
              </div>
            </div>

            {/* Waiter */}
            <div className="p-6 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between hover:border-primary/40 transition-all group">
              <div className="space-y-4">
                <div className="size-12 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold text-xl grid place-items-center">
                  🛎️
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg text-foreground">Waiter</h3>
                    <Badge variant="outline" className="text-[10px] uppercase font-mono">
                      /waiter
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                    Dining room staff view active table sessions, receive diner service call buzzers, and place or amend table orders seamlessly.
                  </p>
                </div>
              </div>
              <div className="pt-6 border-t border-border/60 mt-6">
                <Link href="/waiter">
                  <Button variant="ghost" size="xs" className="w-full text-xs text-primary group-hover:bg-primary/5">
                    Open Waiter Route →
                  </Button>
                </Link>
              </div>
            </div>

            {/* Kitchen */}
            <div className="p-6 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between hover:border-primary/40 transition-all group">
              <div className="space-y-4">
                <div className="size-12 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold text-xl grid place-items-center">
                  🍳
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg text-foreground">Kitchen</h3>
                    <Badge variant="outline" className="text-[10px] uppercase font-mono">
                      /kitchen
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                    Line cooks and head chefs manage the Kitchen Display System (KDS), bumping order tickets through cooking, plating, and ready-to-serve stages.
                  </p>
                </div>
              </div>
              <div className="pt-6 border-t border-border/60 mt-6">
                <Link href="/kitchen">
                  <Button variant="ghost" size="xs" className="w-full text-xs text-primary group-hover:bg-primary/5">
                    Open Kitchen Route →
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Pricing & Subscription Section ──────────────────────────── */}
      <section id="pricing" className="py-24 px-6 max-w-7xl mx-auto w-full space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <Badge variant="secondary" className="px-3 py-1 text-xs">
            Simple, Transparent Pricing
          </Badge>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            Choose the Right Plan for Your Restaurant
          </h2>
          <p className="text-muted-foreground text-sm">
            All plans include full access to the 4 role dashboards, subdomains, and customer ordering. Upgrade or cancel anytime.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
          {PLANS.map((plan) => {
            return (
              <div
                key={plan.id}
                className={`relative flex flex-col justify-between rounded-3xl border p-8 transition-all ${plan.highlighted
                  ? "border-primary bg-card ring-2 ring-primary/20 shadow-xl shadow-primary/5"
                  : "border-border bg-card/60 shadow-xs"
                  }`}
              >
                {plan.highlighted && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <Badge className="bg-primary text-primary-foreground text-xs px-3 py-0.5">
                      Most Popular
                    </Badge>
                  </div>
                )}

                <div className="space-y-6">
                  <div>
                    <h3 className="text-xl font-bold text-foreground">{plan.name}</h3>
                    <p className="text-xs text-muted-foreground mt-1">{plan.tagline}</p>
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold tracking-tight text-foreground">
                      ${plan.priceMonthly}
                    </span>
                    <span className="text-xs text-muted-foreground">/ month</span>
                  </div>

                  <div className="space-y-2.5 pt-4 border-t border-border">
                    <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
                      Included Features:
                    </span>
                    <ul className="space-y-2 text-xs text-muted-foreground">
                      {plan.features.map((feat, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <span className="text-primary font-bold">✓</span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-8 mt-6 border-t border-border/60">
                  <Link href={`/register?plan=${plan.id}`}>
                    <Button
                      variant={plan.highlighted ? "default" : "outline"}
                      className="w-full h-11 rounded-2xl text-xs font-semibold"
                    >
                      Start 14-Day Free Trial
                    </Button>
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────────────── */}
      <footer className="border-t border-border mt-auto py-10 px-6 bg-card text-xs text-muted-foreground">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <div className="size-6 rounded-lg bg-primary text-primary-foreground font-bold text-xs grid place-items-center">
              R
            </div>
            <span>RestoOS Multi-Tenant Platform</span>
          </div>

          <div className="flex items-center gap-6">
            <Link href="/login" className="hover:text-foreground">
              Sign In
            </Link>
            <Link href="/register" className="hover:text-foreground">
              Register
            </Link>
            <Link href="/docs" className="hover:text-foreground">
              Documentation
            </Link>
            <Link href="/store" className="hover:text-foreground">
              Customer Store
            </Link>
          </div>

          <p>© {new Date().getFullYear()} RestoOS Inc. All rights reserved.</p>
        </div>
      </footer>
    </div>
  )
}
