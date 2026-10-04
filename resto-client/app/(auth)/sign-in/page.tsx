/**
 * Sign-in page.
 *
 * Posts to Better Auth's `/api/auth/sign-in/email` endpoint via
 * `authClient.signIn.email()`. On success, navigates to `?next=` or
 * `/dashboard`.
 */
"use client"

import * as React from "react"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { authClient } from "@/lib/auth-client"
import { extractErrorMessage } from "@/lib/api/client"

// `useSearchParams()` requires a Suspense boundary during static
// generation in Next.js 16+. Splitting the form into a child component
// lets the page itself stay as the static entry while the inner part
// streams.
export default function SignInPage() {
  return (
    <React.Suspense fallback={<SignInFallback />}>
      <SignInForm />
    </React.Suspense>
  )
}

function SignInFallback() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">
          Sign in to your dashboard
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1">Loading…</p>
      </div>
    </div>
  )
}

function SignInForm() {
  const search = useSearchParams()
  const next = search.get("next") || "/dashboard"

  // Deep-link prefill used by the one-click buttons on /docs, which pass the
  // published demo account so testers don't have to copy/paste by hand.
  const [email, setEmail] = React.useState(() => search.get("email") ?? "")
  const [password, setPassword] = React.useState(
    () => search.get("password") ?? "",
  )
  const [pending, startTransition] = React.useTransition()
  const [error, setError] = React.useState<string | null>(null)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    startTransition(async () => {
      try {
        const res = await authClient.signIn.email({
          email: email.trim(),
          password,
        })
        if ("error" in res && res.error) {
          const msg = res.error.message ?? "Invalid email or password"
          setError(msg)
          toast.error(msg)
          return
        }

        // Better Auth does not automatically select an active organization upon email login.
        // Auto-activate the user's first available organization so that /dashboard's
        // requireOrg guard can proceed immediately.
        try {
          const orgsRes = await authClient.organization.list()
          const raw = (orgsRes as { data?: unknown })?.data ?? orgsRes
          const list = Array.isArray(raw)
            ? raw
            : ((raw as { items?: unknown[] })?.items ?? [])
          if (list.length > 0 && (list[0] as { id?: string }).id) {
            await authClient.organization.setActive({
              organizationId: (list[0] as { id: string }).id,
            })
          }
        } catch {
          // If client-side activation fails, server-side requireOrg will auto-resolve
        }

        toast.success("Welcome back")
        // Use full navigation so all newly set session and organization cookies are sent
        window.location.href = next
      } catch (err) {
        const msg = extractErrorMessage(err)
        setError(msg)
        toast.error(msg)
      }
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">
          Sign in to your dashboard
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          Use the email and password of your staff account.
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            placeholder="aarav@saffronandsalt.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/sign-in"
              className="text-[11px] text-muted-foreground hover:text-foreground"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            minLength={8}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && (
          <div className="text-[12px] rounded-lg px-3 py-2 bg-destructive/10 text-destructive">
            {error}
          </div>
        )}

        <Button
          type="submit"
          className="w-full rounded-xl"
          size="lg"
          disabled={pending}
        >
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <div className="text-[12px] text-muted-foreground text-center">
        New to Saffron &amp; Salt?{" "}
        <Link
          href="/sign-up"
          className="text-foreground hover:underline font-medium"
        >
          Create a tenant
        </Link>
      </div>
    </div>
  )
}
