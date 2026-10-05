"use client"

/**
 * DocsShell — the layout used by every `/docs/*` page.
 *
 * Visual model: a fixed sidebar on the left with chapter nav, a
 * sticky page title bar with search, and a scrolling content column
 * that animates each section in as it enters the viewport.
 *
 * Animations are declarative (CSS-only) so the docs page is fully
 * prerenderable. No GSAP runtime cost.
 *
 * Why the sidebar scrolls independently: docs pages get long; giving
 * the sidebar its own overflow context keeps the chapter list pinned
 * without needing a JS scroll-spy.
 */
import * as React from "react"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { ChevronRight, Code, FileText, Sparkles } from "lucide-react"

import { cn } from "@/lib/utils"

import { ROUTES, SECTIONS, findSectionForRoute } from "./docs-data"
import { FadeIn, Marquee, PulseDot, SplitText } from "./animated-text"

export function DocsShell({
  children,
  eyebrow = "Product documentation",
  title,
  description,
}: {
  children: React.ReactNode
  eyebrow?: string
  title?: string
  description?: string
}) {
  const pathname = usePathname()

  // ── Active chapter detection ──────────────────────────
  // Hash-based: `#orders`, `#kds`, etc. Falls back to undefined when
  // no hash is present so nothing is highlighted on page load.
  const [activeSectionId, setActiveSectionId] = React.useState<string | null>(
    null,
  )
  React.useEffect(() => {
    function syncFromHash() {
      const id = window.location.hash?.replace("#", "") ?? null
      setActiveSectionId(id || null)
    }
    syncFromHash()
    window.addEventListener("hashchange", syncFromHash)
    return () => window.removeEventListener("hashchange", syncFromHash)
  }, [])

  return (
    <div className="min-h-screen bg-gradient-to-b from-docs-canvas via-docs-canvas to-muted/30 text-foreground">
      {/* ── TOP META BAR ────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-4 px-6">
          <Link
            href="/"
            className="group flex items-center gap-2 font-semibold tracking-tight"
          >
            <span className="grid size-7 place-items-center rounded-lg bg-foreground text-background">
              <Sparkles className="size-3.5" />
            </span>
            <span className="text-[15px]">Saffron & Salt</span>
            <span className="ml-1 rounded-md border border-border bg-muted/40 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              docs
            </span>
          </Link>

          <span className="ml-2 hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 sm:inline-flex">
            <PulseDot color="bg-emerald-500" />
            Demo environment
          </span>

          <nav className="ml-auto hidden items-center gap-5 text-[13px] text-muted-foreground md:flex">
            <a href="#credentials" className="hover:text-foreground">Credentials</a>
            <a href="#chapters" className="hover:text-foreground">Chapters</a>
            <a href="#api" className="hover:text-foreground">API</a>
          </nav>

          <Link
            href="/sign-in"
            className="ml-2 rounded-md bg-foreground px-3 py-1.5 text-[12px] font-medium text-background hover:opacity-90"
          >
            Sign in →
          </Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-8 px-6 py-10 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* ── SIDEBAR ──────────────────────────────────── */}
        {/* The negative margin/padding pair keeps the panel in place while
            widening the scroll clip box, so the panel's shadow can bleed
            sideways instead of being cut at the aside edge. */}
        <aside className="lg:sticky lg:top-[72px] lg:-mx-3 lg:max-h-[calc(100vh-88px)] lg:overflow-y-auto lg:px-3">
          <div className="rounded-2xl border border-border bg-card p-4 shadow-[0_1px_2px_-1px_rgba(0,0,0,0.06),0_12px_32px_-14px_rgba(0,0,0,0.18)] dark:shadow-none">
            <div className="mb-3 flex items-center gap-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <FileText className="size-3" />
              Chapters
            </div>

            <ol className="space-y-0.5 text-[13px]">
              {SECTIONS.map((s, i) => {
                const isActive = activeSectionId === s.id
                return (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      className={cn(
                        "group flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-muted",
                        isActive && "bg-muted font-medium",
                      )}
                    >
                      <span className="grid size-5 place-items-center rounded-md bg-muted text-[10px] font-semibold text-muted-foreground group-hover:bg-foreground group-hover:text-background">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="truncate">{s.title}</span>
                      <ChevronRight className="ml-auto size-3 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                    </a>
                  </li>
                )
              })}
            </ol>

            <div className="mt-5 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
              <div className="mb-1 flex items-center gap-1.5 px-2 font-semibold uppercase tracking-wider">
                <Code className="size-3" /> Reference
              </div>
              <Link
                href="/api"
                className="block rounded-md px-2 py-1 hover:bg-muted"
              >
                API Health
              </Link>
              <Link
                href="/preview"
                className="block rounded-md px-2 py-1 hover:bg-muted"
              >
                Theme Preview
              </Link>
            </div>
          </div>

          {/* Side note */}
          <div className="mt-4 rounded-2xl border border-dashed border-border/80 bg-card/30 p-4 text-[12px] leading-relaxed text-muted-foreground">
            <p>
              This documentation is part of the application source. To
              change it, edit{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-[11px]">
                components/docs/
              </code>
              .
            </p>
          </div>
        </aside>

        {/* ── MAIN CONTENT ─────────────────────────────── */}
        <main className="min-w-0">
          {(title || eyebrow || description) && (
            <div className="mb-10">
              {eyebrow && (
                <FadeIn delay={50}>
                  <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    <span className="inline-block size-1.5 rounded-full bg-foreground" />
                    {eyebrow}
                  </div>
                </FadeIn>
              )}
              {title && (
                <h1 className="text-balance text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl">
                  <SplitText text={title} delay={150} stagger={0.02} />
                </h1>
              )}
              {description && (
                <FadeIn delay={600}>
                  <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </FadeIn>
              )}
            </div>
          )}

          {/* Marquee of routes' shortest slugs */}
          <div className="mb-12 -mx-2">
            <Marquee
              speed={48}
              items={SECTIONS.map((s) => (
                <span
                  key={s.id}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1 text-[12px] text-muted-foreground",
                  )}
                >
                  <s.icon className="size-3.5" />
                  {s.title}
                </span>
              ))}
            />
          </div>

          {children}

          {/* ── END NOTE ────────────────────────────────── */}
          <FadeIn className="mt-20 rounded-2xl border border-border bg-card/60 p-6">
            <div className="flex flex-wrap items-center gap-3">
              <Sparkles className="size-4 text-muted-foreground" />
              <p className="text-[13px] text-muted-foreground">
                Documentation auto-generated from the route table at{" "}
                <code className="rounded bg-muted px-1 py-0.5">
                  components/docs/docs-data.tsx
                </code>
                . {ROUTES.length} routes, {SECTIONS.length} chapters.
              </p>
            </div>
          </FadeIn>
        </main>
      </div>
    </div>
  )
}
