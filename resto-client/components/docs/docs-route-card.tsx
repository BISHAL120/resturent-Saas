"use client"

/**
 * `RouteCard` — a single feature/route detail card.
 *
 * Composed of:
 *   • Title row (icon, name, deep-link button)
 *   • Summary + audience chips
 *   • "Use cases" — what you'd use this for in real life
 *   • "How to use" — step-by-step checklist
 *   • "What you'll see" — list of UI elements
 *   • Optional "Notes" warnings at the bottom
 *
 * Used inside every docs section. The checklist uses native checkbox
 * styling (functional but read-only by default) so it visually pops
 * against plain text.
 */
import * as React from "react"

import Link from "next/link"
import {
  ArrowUpRight,
  Eye,
  ListChecks,
  Sparkles,
  Target,
  Users2,
} from "lucide-react"

import { cn } from "@/lib/utils"

import type { Route } from "./docs-data"
import { Reveal } from "./animated-text"

export function RouteCard({ route, index }: { route: Route; index: number }) {
  const Icon = route.icon
  return (
    <Reveal delay={index * 60}>
      <article
        id={route.slug}
        className={cn(
          "group relative overflow-hidden rounded-2xl border border-border bg-card/60 p-6 transition-all",
          "scroll-mt-24 hover:-translate-y-0.5 hover:border-foreground/30 hover:shadow-md"
        )}
      >
        {/* background tint */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 opacity-0 transition-opacity group-hover:opacity-100"
          style={{
            background:
              "radial-gradient(60% 60% at 50% 0%, color-mix(in oklch, currentColor 6%, transparent) 0%, transparent 60%)",
          }}
        />

        {/* ── header ── */}
        <header className="mb-4 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-foreground/[0.04] ring-1 ring-border">
              <Icon className="size-[18px]" />
            </span>
            <div>
              <h3 className="text-[17px] font-semibold tracking-tight">
                {route.title}
              </h3>
              <p className="mt-0.5 font-mono text-[12px] text-muted-foreground">
                {route.href}
              </p>
            </div>
          </div>
          {route.isPattern ? (
            <span
              title="Dynamic route pattern — reached from the parent list view"
              className="inline-flex shrink-0 cursor-default items-center gap-1 rounded-md border border-dashed border-border bg-background px-2.5 py-1 text-[11.5px] font-medium text-muted-foreground/70"
            >
              Pattern
            </span>
          ) : (
            <Link
              href={route.href}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-[11.5px] font-medium text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
            >
              Open <ArrowUpRight className="size-3" />
            </Link>
          )}
        </header>

        {/* ── summary ── */}
        <p className="mb-4 text-[14px] leading-relaxed text-foreground/85">
          {route.summary}
        </p>

        {/* ── audience chips ── */}
        <div className="mb-5 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase">
            <Users2 className="size-3" /> For
          </span>
          {route.audience.map((a) => (
            <span
              key={a}
              className="inline-flex items-center rounded-full border border-border bg-background px-2 py-0.5 text-[11.5px] text-muted-foreground"
            >
              {a}
            </span>
          ))}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {/* ── use cases ── */}
          <section>
            <h4 className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              <Sparkles className="size-3" />
              Use cases
            </h4>
            <ul className="space-y-1.5 text-[13px] leading-relaxed text-foreground/80">
              {route.useCases.map((u, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-2 inline-block size-1 shrink-0 rounded-full bg-foreground/40" />
                  <span>{u}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* ── what you'll see ── */}
          <section>
            <h4 className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              <Eye className="size-3" />
              What you'll see
            </h4>
            <ul className="space-y-1 text-[13px] leading-relaxed text-foreground/80">
              {route.whatYouSee.map((w, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-2 inline-block size-1 shrink-0 rounded-full bg-foreground/30" />
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* ── how to use (checklist) ── */}
        <section className="mt-5 border-t border-border/70 pt-4">
          <h4 className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            <ListChecks className="size-3" />
            How to use
          </h4>
          <ol className="space-y-1.5 text-[13px] leading-relaxed text-foreground/85">
            {route.howToUse.map((step, i) => (
              <li key={i} className="flex gap-2.5">
                <span className="grid size-5 shrink-0 place-items-center rounded-full border border-border bg-background font-mono text-[10px] text-muted-foreground">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* ── notes ── */}
        {route.notes && route.notes.length > 0 && (
          <section className="mt-5 rounded-xl border border-dashed border-amber-500/30 bg-amber-500/[0.06] p-3">
            <h4 className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-amber-700 uppercase dark:text-amber-300">
              <Target className="size-3" />
              Notes
            </h4>
            <ul className="space-y-1 text-[12.5px] leading-relaxed text-amber-900/90 dark:text-amber-100/90">
              {route.notes.map((n, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-2 inline-block size-1 shrink-0 rounded-full bg-amber-700/60" />
                  <span>{n}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </Reveal>
  )
}
