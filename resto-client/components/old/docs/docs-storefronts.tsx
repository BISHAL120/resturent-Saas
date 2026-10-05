"use client"

/**
 * `DocsStorefrontsSection` — the customer-facing variants of the app.
 *
 * Cards link to each `/store*` and `/preview` URL and explain what
 * trade-off the variant explores.
 */
import * as React from "react"

import Link from "next/link"
import { ArrowUpRight, Store } from "lucide-react"

import { STOREFRONTS } from "./docs-data"
import { FadeIn, Reveal, SplitText } from "./animated-text"

export function DocsStorefrontsSection() {
  return (
    <section id="storefronts" className="mb-16 scroll-mt-24">
      <Reveal>
        <div className="mb-5 flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-foreground text-background">
            <Store className="size-3.5" />
          </span>
          <h2 className="text-xl font-semibold tracking-tight">
            <SplitText text="Storefront variants" stagger={0.02} />
          </h2>
          <span className="ml-2 text-[11px] uppercase tracking-wider text-muted-foreground">
            guest-facing flows
          </span>
        </div>
      </Reveal>

      <p className="mb-6 max-w-2xl text-[14px] leading-relaxed text-muted-foreground">
        Different layouts for different guest entry points — QR on
        table, takeout, pickup, reservations, delivery, and kiosk.
        Each variant ships as its own route under <code className="rounded bg-muted px-1 py-0.5 text-[12px]">/store*</code>.
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {STOREFRONTS.map((s, i) => (
          <Reveal key={s.slug} delay={i * 60}>
            <Link
              href={s.href}
              className="group block rounded-2xl border border-border bg-card/60 p-4 transition-all hover:-translate-y-0.5 hover:border-foreground/30 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-[11px] text-muted-foreground">
                    {s.href}
                  </div>
                  <h3 className="mt-1 text-[14.5px] font-semibold tracking-tight">
                    {s.title}
                  </h3>
                </div>
                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                {s.note}
              </p>
            </Link>
          </Reveal>
        ))}
      </div>

      <FadeIn className="mt-7" delay={200}>
        <div className="rounded-2xl border border-dashed border-border bg-card/40 p-4 text-[13px] text-muted-foreground">
          Want to design a new variant? Copy a{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-[12px]">
            components/store-front-variants/store-1/
          </code>{" "}
          folder, tweak the layout, drop it into a new{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-[12px]">
            app/store7/
          </code>{" "}
          directory, and you're live.
        </div>
      </FadeIn>
    </section>
  )
}
