"use client"

import * as React from "react"
import { Mail } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

import { useLocale } from "../lib/storefront-state"

/** Offers subscription card. */
export function Newsletter() {
  const { t } = useLocale()
  const [email, setEmail] = React.useState("")
  const [subscribed, setSubscribed] = React.useState(false)
  const [error, setError] = React.useState("")

  function subscribe(e: React.FormEvent) {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter a valid email address.")
      return
    }
    setError("")
    setSubscribed(true)
    toast.success("You're on the list!")
  }

  return (
    <section className="rounded-2xl border border-[var(--store-divider)] bg-card p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[var(--store-surface)] text-[#e06d0c]">
          <Mail className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-[15px] font-extrabold tracking-tight text-[var(--store-ink)]">
            {t("home.newsletter")}
          </h2>
          <p className="text-[11px] text-[var(--store-muted)]">
            New dishes and offers — no spam, unsubscribe anytime.
          </p>
        </div>
      </div>

      {subscribed ? (
        <p className="mt-3 rounded-xl bg-[#eaf7f0] p-3 text-[12px] font-semibold text-[#1f7a4d]">
          Subscribed as {email.trim()}. Watch your inbox for the next offer.
        </p>
      ) : (
        <form onSubmit={subscribe} className="mt-3 space-y-2">
          <div className="flex gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setError("")
              }}
              placeholder="you@example.com"
              aria-label="Email address"
              className="h-12 min-w-0 flex-1 rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] px-3.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019] sm:text-sm"
            />
            <Button type="submit" className="h-12 shrink-0 rounded-xl px-5">
              Subscribe
            </Button>
          </div>
          {error && (
            <p
              role="alert"
              className="text-[11px] font-semibold text-destructive"
            >
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  )
}
