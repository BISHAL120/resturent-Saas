"use client"

/**
 * `DocsApiSection` — surface-level reference for every route under
 * `/api`. This is not the full OpenAPI doc; it's a browseable index
 * for the developer-curious.
 *
 * Layout: method-colored badge → path → one-line summary → module tag.
 *
 * Click any row to copy its path.
 */
import * as React from "react"

import { Check, Copy, Server } from "lucide-react"

import { cn } from "@/lib/utils"

import { API_ROUTES, type ApiRoute } from "./docs-data"
import { FadeIn, Reveal, SplitText } from "./animated-text"

const METHOD_COLORS: Record<ApiRoute["method"], string> = {
  GET: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-emerald-500/30",
  POST: "bg-sky-500/15 text-sky-700 dark:text-sky-300 ring-sky-500/30",
  PATCH: "bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-amber-500/30",
  PUT: "bg-violet-500/15 text-violet-700 dark:text-violet-300 ring-violet-500/30",
  DELETE: "bg-rose-500/15 text-rose-700 dark:text-rose-300 ring-rose-500/30",
}

function ApiRow({ route, index }: { route: ApiRoute; index: number }) {
  const [copied, setCopied] = React.useState(false)

  function copy() {
    navigator.clipboard?.writeText(route.path).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  return (
    <Reveal delay={Math.min(index * 20, 400)}>
      <button
        type="button"
        onClick={copy}
        className={cn(
          "group flex w-full items-center gap-3 rounded-xl border border-border bg-card/50 px-3 py-2.5 text-left transition-all hover:border-foreground/30 hover:bg-card"
        )}
      >
        <span
          className={cn(
            "inline-flex w-14 shrink-0 items-center justify-center rounded-md px-1.5 py-1 font-mono text-[10.5px] font-semibold ring-1 ring-inset",
            METHOD_COLORS[route.method]
          )}
        >
          {route.method}
        </span>
        <code className="shrink-0 truncate font-mono text-[12.5px] sm:w-[280px]">
          {route.path}
        </code>
        <span className="hidden grow truncate text-[12.5px] text-muted-foreground md:inline">
          {route.summary}
        </span>
        <span className="hidden shrink-0 rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[10.5px] text-muted-foreground sm:inline">
          {route.module}
        </span>
        <span className="ml-auto inline-flex shrink-0 items-center text-[11px] text-muted-foreground">
          {copied ? (
            <>
              <Check className="mr-1 size-3 text-emerald-500" /> copied
            </>
          ) : (
            <>
              <Copy className="mr-1 size-3 opacity-0 transition-opacity group-hover:opacity-100" />
              <span className="opacity-0 transition-opacity group-hover:opacity-100">
                copy
              </span>
            </>
          )}
        </span>
      </button>
    </Reveal>
  )
}

export function DocsApiSection() {
  const grouped = React.useMemo(() => {
    const m = new Map<string, ApiRoute[]>()
    for (const r of API_ROUTES) {
      const arr = m.get(r.module) ?? []
      arr.push(r)
      m.set(r.module, arr)
    }
    return Array.from(m.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [])

  return (
    <section id="api" className="mb-16 scroll-mt-24">
      <Reveal>
        <div className="mb-6 flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-foreground text-background">
            <Server className="size-3.5" />
          </span>
          <h2 className="text-xl font-semibold tracking-tight">
            <SplitText text="API surface" stagger={0.02} />
          </h2>
          <span className="ml-2 text-[11px] tracking-wider text-muted-foreground uppercase">
            {API_ROUTES.length} endpoints
          </span>
        </div>

        <p className="mb-6 max-w-2xl text-[14px] leading-relaxed text-muted-foreground">
          Screens call these versioned route handlers through the shared API
          client. Paths with a bracket segment are patterns reached from their
          parent list. Click any row to copy its path.
        </p>
      </Reveal>

      <div className="space-y-6">
        {grouped.map(([module, routes]) => (
          <FadeIn key={module}>
            <h3 className="mb-2 inline-flex items-center gap-2 font-mono text-[12px] tracking-wider text-muted-foreground uppercase">
              <span className="inline-block size-1.5 rounded-full bg-foreground/60" />
              {module}
            </h3>
            <div className="space-y-1.5">
              {routes.map((r, i) => (
                <ApiRow key={`${r.method}-${r.path}`} route={r} index={i} />
              ))}
            </div>
          </FadeIn>
        ))}
      </div>
    </section>
  )
}
