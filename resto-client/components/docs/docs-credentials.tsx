"use client"

/**
 * Credentials section — shown at the top of the docs so any visitor
 * can immediately copy a demo account and try the live app.
 *
 * The component is a single panel with:
 *   • Quick-fact strip (org / branch / currency / sign-in URL)
 *   • A list of role credentials as interactive cards
 *   • Click-to-copy on email and password with a toast
 *
 * The reveal animation staggers each card by 80 ms so the panel feels
 * alive as the page lands.
 */
import * as React from "react"

import Link from "next/link"
import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  LogIn,
  ShieldCheck,
} from "lucide-react"

import { cn } from "@/lib/utils"

import { CREDENTIALS, QUICK_FACTS } from "./docs-data"
import { FadeIn, Reveal, SplitText, Typewriter } from "./animated-text"

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = React.useState(false)

  async function onClick() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      // Clipboard API can fail in insecure contexts; fallback:
      const ta = document.createElement("textarea")
      ta.value = value
      document.body.appendChild(ta)
      ta.select()
      document.execCommand("copy")
      document.body.removeChild(ta)
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
      )}
      aria-label={`Copy ${label}`}
    >
      {copied ? (
        <Check className="size-3 text-emerald-500" />
      ) : (
        <Copy className="size-3" />
      )}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  )
}

function CredRow({
  cred,
  index,
}: {
  cred: (typeof CREDENTIALS)[number]
  index: number
}) {
  // The card heading already carries the full role; the button drops the
  // trailing qualifier so every button stays on one line.
  const shortRole = cred.role.replace(/\s*\(.*\)$/, "")

  return (
    <Reveal delay={index * 80}>
      <article
        className={cn(
          "group relative overflow-hidden rounded-2xl border border-border bg-card/70 p-5 transition-all hover:border-foreground/30 hover:shadow-sm"
        )}
      >
        {/* accent bar */}
        <div
          className={cn(
            "absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r",
            cred.badge === "recommended"
              ? "from-emerald-500 via-amber-400 to-rose-500"
              : "from-muted-foreground/30 to-muted-foreground/10"
          )}
        />

        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-semibold tracking-tight">
                {cred.role}
              </h3>
              {cred.badge === "recommended" && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-amber-700 uppercase dark:text-amber-300">
                  <ShieldCheck className="size-2.5" />
                  recommended
                </span>
              )}
            </div>
            <ul className="mt-2 space-y-0.5 text-[12.5px] text-muted-foreground">
              {cred.permissions.map((p) => (
                <li key={p} className="flex gap-1.5">
                  <span className="mt-[7px] size-1 shrink-0 rounded-full bg-muted-foreground/50" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-foreground/[0.04] text-foreground">
            <KeyRound className="size-4" />
          </span>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-2 text-[12.5px]">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-border bg-background/60 px-3 py-2">
            <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              Email
            </dt>
            <dd className="flex items-center gap-2">
              <code className="font-mono text-[12px]">{cred.email}</code>
              <CopyButton value={cred.email} label="email" />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-border bg-background/60 px-3 py-2">
            <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              Password
            </dt>
            <dd className="flex items-center gap-2">
              <code className="font-mono text-[12px]">{cred.password}</code>
              <CopyButton value={cred.password} label="password" />
            </dd>
          </div>
        </dl>

        {/* One-click deep link: opens /sign-in in a new tab with the fields
            already filled. The credentials are the published demo accounts,
            so carrying them in the query string is intentional. */}
        <a
          href={`/sign-in?email=${encodeURIComponent(cred.email)}&password=${encodeURIComponent(cred.password)}`}
          target="_blank"
          rel="noopener noreferrer"
          title={`Open /sign-in in a new tab with ${cred.role} pre-filled`}
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-foreground px-3 py-2 text-[12.5px] font-medium text-background transition-opacity hover:opacity-90"
        >
          <LogIn className="size-3.5" />
          Sign in as {shortRole}
          <ExternalLink className="size-3 opacity-70" />
        </a>
      </article>
    </Reveal>
  )
}

export function DocsCredentials() {
  return (
    <section id="credentials" className="mb-16 scroll-mt-20">
      {/* heading */}
      <div className="mb-5 flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-lg bg-foreground text-background">
          <KeyRound className="size-3.5" />
        </span>
        <h2 className="text-xl font-semibold tracking-tight">
          <SplitText text="Demo credentials" stagger={0.02} />
        </h2>
        <span className="ml-2 text-[11px] tracking-wider text-muted-foreground uppercase">
          one-click · pre-filled
        </span>
      </div>

      <FadeIn delay={100}>
        <p className="mb-6 max-w-2xl text-[14px] leading-relaxed text-muted-foreground">
          The application is shipped with a fully seeded demo database. Use any
          of the accounts below to land in a different role — you'll see exactly
          the screens, permissions, and data that someone in that role sees on a
          normal day.
        </p>
      </FadeIn>

      {/* quick facts */}
      <Reveal className="mb-6">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {QUICK_FACTS.map((q) => (
            <li
              key={q.label}
              className="rounded-xl border border-border bg-card/60 px-3 py-2.5"
            >
              <div className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                {q.label}
              </div>
              <div className="mt-0.5 truncate font-mono text-[12.5px]">
                {q.value}
              </div>
            </li>
          ))}
        </ul>
      </Reveal>

      {/* credentials grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CREDENTIALS.map((cred, i) => (
          <CredRow key={cred.email} cred={cred} index={i} />
        ))}
      </div>

      {/* CTA: go sign in */}
      <FadeIn delay={300} className="mt-7">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-border bg-card/40 p-5">
          <LogIn className="size-5 text-muted-foreground" />
          <div className="grow">
            <p className="text-[14px] font-medium">Ready to try it?</p>
            <p className="text-[12.5px] text-muted-foreground">
              The sign-in form is at{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-[11.5px]">
                /sign-in
              </code>
              . After signing in you'll land on your role's dashboard:{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-[11.5px]">
                /admin
              </code>
              ,{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-[11.5px]">
                /manager
              </code>
              ,{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-[11.5px]">
                /waiter
              </code>{" "}
              or{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-[11.5px]">
                /kitchen
              </code>
              .
            </p>
          </div>
          <Link
            href="/sign-in"
            className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-3.5 py-2 text-[12.5px] font-medium text-background hover:opacity-90"
          >
            Open sign-in <ExternalLink className="size-3.5" />
          </Link>
        </div>
      </FadeIn>

      {/* typewriter hint */}
      <FadeIn delay={500}>
        <p className="mt-6 text-[12px] text-muted-foreground">
          <Typewriter
            text="Tip — switch between Admin, Manager, Waiter, and Kitchen to see how the same workspace changes shape for each role."
            speed={14}
          />
        </p>
      </FadeIn>
    </section>
  )
}
