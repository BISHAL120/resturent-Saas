"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { authClient } from "@/lib/auth-client"
import { tenantUrl } from "@/lib/tenant/domain"
import { EyeClosed, EyeIcon } from "lucide-react"

export default function MainSignInPage() {
  const router = useRouter()
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  // The public docs page deep-links demo accounts with ?email=&password=.
  // Prefill them, then strip the query so the password does not linger in
  // the address bar or browser history.
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const nextEmail = params.get("email")
    const nextPassword = params.get("password")
    if (!nextEmail && !nextPassword) return
    if (nextEmail) setEmail(nextEmail)
    if (nextPassword) setPassword(nextPassword)
    window.history.replaceState(null, "", window.location.pathname)
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setPending(true)

    try {
      const res = await authClient.signIn.email({
        email: email.trim(),
        password,
      })

      if (res.error) {
        throw new Error(res.error.message || "Failed to sign in")
      }

      toast.success("Signed in successfully!")

      // Fetch user's organizations
      const orgsRes = await authClient.organization.list()
      const orgs = orgsRes?.data ?? []

      if (orgs.length > 0) {
        const primaryOrg = orgs[0]

        // Bind the apex session to the tenant now. The tenant-host session
        // created by the one-time token is bound again on the workspace login
        // page; this keeps both sides of the handoff consistent.
        const activation = await authClient.organization.setActive({
          organizationId: primaryOrg.id,
        })
        if (activation.error) {
          toast.warning(
            "The workspace session will be completed on the next page.",
          )
        }

        // Session cookies are host-only, so the apex session can't follow the
        // browser to the tenant subdomain. Mint a short-lived single-use
        // token and verify it on the tenant host (see the workspace login
        // page) to establish the session there.
        const tokenRes = await authClient.oneTimeToken.generate()
        if (tokenRes?.data?.token) {
          window.location.href = tenantUrl(
            primaryOrg.slug,
            `/login?ott=${encodeURIComponent(tokenRes.data.token)}&next=/admin`,
          )
          return
        }

        // Fallback: sign in directly on the workspace's own login page.
        window.location.href = tenantUrl(primaryOrg.slug, "/login")
      } else {
        router.push("/create-workspace")
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid credentials"
      setError(msg)
      toast.error(msg)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-6 bg-card border border-border p-8 rounded-2xl shadow-sm">
        <div className="space-y-2 text-center">
          <Link href="/" className="inline-flex items-center gap-2 font-bold text-lg">
            <div className="size-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold">
              R
            </div>
            <span>RestoPlatform</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Sign In</h1>
          <p className="text-sm text-muted-foreground">
            Sign in to access your restaurant workspaces or create a new one.
          </p>
        </div>

        {error && (
          <div className="text-xs rounded-xl px-3 py-2 bg-destructive/10 text-destructive border border-destructive/20">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground transition-colors cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeIcon className="size-4" />
                ) : (
                  <EyeClosed className="size-4" />
                )}
              </button>
            </div>
          </div>

          <Button type="submit" className="w-full rounded-xl" size="lg" disabled={pending}>
            {pending ? "Signing in…" : "Sign In"}
          </Button>
        </form>

        <div className="text-xs text-muted-foreground text-center border-t border-border pt-4">
          Don&apos;t have a workspace yet?{" "}
          <Link
            href="/create-workspace"
            className="text-foreground hover:underline font-semibold"
          >
            Create Workspace
          </Link>
        </div>
      </div>
    </div>
  )
}
