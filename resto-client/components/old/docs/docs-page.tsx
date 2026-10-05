"use client"

/**
 * `DocsPage` — top-level composition used by `/docs`. Glues the shell,
 * the credentials panel, every section, the API reference, and the
 * storefronts index into a single, scroll-animated document.
 *
 * Sections render in the order declared in `SECTIONS` so the chapters
 * match the sidebar exactly.
 */
import * as React from "react"

import { DocsShell } from "./docs-shell"
import { DocsCredentials } from "./docs-credentials"
import { DocsSection } from "./docs-section"
import { DocsApiSection } from "./docs-api-section"
import { DocsStorefrontsSection } from "./docs-storefronts"
import { ROUTES, SECTIONS, routesBySection } from "./docs-data"
import { FadeIn } from "./animated-text"

export function DocsPage() {
  return (
    <DocsShell
      eyebrow="Product documentation"
      title="Run the restaurant from one screen."
      description="A full tour of every dashboard module, the API surface underneath it, and the storefront variants guests see on their phone. Sign in with one of the demo accounts to try every route live."
    >
      <FadeIn>
        <DocsCredentials />
      </FadeIn>

      <div id="chapters">
        {SECTIONS.map((section) => (
          <DocsSection
            key={section.id}
            section={section}
            routes={routesBySection(section.id)}
          />
        ))}
      </div>

      <DocsStorefrontsSection />

      <DocsApiSection />

      {/* Quick link block */}
      <FadeIn className="mb-16" delay={100}>
        <div className="rounded-2xl border border-border bg-card/60 p-6">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Quick links
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ROUTES.slice(0, 9).map((r) => (
              <a
                key={r.slug}
                href={`#${r.slug}`}
                className="group flex items-center justify-between gap-2 rounded-lg border border-border bg-background/50 px-3 py-2 text-[12.5px] hover:border-foreground/30 hover:bg-card"
              >
                <span className="truncate">{r.title}</span>
                <r.icon className="size-3.5 shrink-0 text-muted-foreground group-hover:text-foreground" />
              </a>
            ))}
          </div>
        </div>
      </FadeIn>
    </DocsShell>
  )
}
