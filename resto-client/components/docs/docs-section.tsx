"use client"

/**
 * `DocsSection` — a chapter in the docs page.
 *
 * Renders an anchored section header with an icon + accent chip, the
 * chapter description, and a stack of `RouteCard`s for every route
 * declared under that section in `docs-data.tsx`.
 *
 * The header animates in on entry; each child card uses `Reveal` so
 * they cascade as you scroll.
 */
import * as React from "react"

import { cn } from "@/lib/utils"

import type { Route, Section } from "./docs-data"
import { RouteCard } from "./docs-route-card"
import { Reveal, SplitText } from "./animated-text"

export function DocsSection({
  section,
  routes,
}: {
  section: Section
  routes: Route[]
}) {
  const Icon = section.icon
  return (
    <section
      id={section.id}
      className={cn(
        "mb-16 scroll-mt-24",
      )}
    >
      {/* ── chapter header ── */}
      <Reveal>
        <div className="mb-6">
          <div className="mb-3 flex items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em]",
                section.accent,
              )}
            >
              <Icon className="size-3" />
              Chapter
            </span>
            <span className="h-px flex-1 bg-gradient-to-r from-border to-transparent" />
            <span className="text-[10.5px] uppercase tracking-wider text-muted-foreground">
              {routes.length} route{routes.length === 1 ? "" : "s"}
            </span>
          </div>

          <h2 className="text-balance text-2xl font-semibold leading-tight tracking-tight md:text-3xl">
            <SplitText text={section.title} stagger={0.02} />
          </h2>
          <p className="mt-1 text-[14px] text-muted-foreground">
            {section.tagline}
          </p>
          <p className="mt-4 max-w-3xl text-[14.5px] leading-relaxed text-foreground/80">
            {section.description}
          </p>
        </div>
      </Reveal>

      {/* ── route cards ── */}
      <div className="grid gap-4">
        {routes.map((r, i) => (
          <RouteCard key={r.slug} route={r} index={i} />
        ))}
      </div>
    </section>
  )
}
