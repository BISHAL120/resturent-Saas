"use client"

import * as React from "react"
import { Mail } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

/** Offers subscription (spec §39) — compact newsletter card. */
export function Newsletter() {
  const [email, setEmail] = React.useState("")
  const [subscribed, setSubscribed] = React.useState(false)
  const [error, setError] = React.useState("")

  function subscribe(event: React.FormEvent) {
    event.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter a valid email address.")
      return
    }
    setError("")
    setSubscribed(true)
    toast.success("✓ You're on the list")
  }

  return (
    <section className="rounded-[16px] bg-[var(--store8-surface)] p-4.5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-[var(--brand)]">
          <Mail className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-[15px] leading-5 font-semibold text-[var(--foreground)]">
            Get offers in your inbox
          </h2>
          <p className="text-[12px] text-[var(--store8-text-secondary)]">
            New dishes and offers. No spam.
          </p>
        </div>
      </div>

      {subscribed ? (
        <p className="mt-3 rounded-[12px] bg-white/70 p-3 text-[13px] font-medium text-[var(--store8-success)]">
          Subscribed as {email.trim()}
        </p>
      ) : (
        <form onSubmit={subscribe} className="mt-3 space-y-2">
          <div className="flex gap-2">
            <input
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setError("")
              }}
              placeholder="you@example.com"
              aria-label="Email address"
              className="h-12 min-w-0 flex-1 rounded-[12px] bg-white px-3.5 text-base outline-none placeholder:text-[var(--store8-placeholder)] focus-visible:ring-2 focus-visible:ring-[var(--brand)] sm:text-[14px]"
            />
            <Button
              type="submit"
              className="h-12 shrink-0 rounded-[12px] px-5 text-[14px] font-semibold"
            >
              Subscribe
            </Button>
          </div>
          {error && (
            <p
              role="alert"
              className="text-[12px] font-medium text-destructive"
            >
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  )
}
