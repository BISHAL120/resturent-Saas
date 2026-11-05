"use client"

import * as React from "react"
import Link from "next/link"
import { useParams, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { authClient } from "@/lib/auth-client"
import { safeNextPath } from "@/lib/tenant/domain"
import { bindSessionToTenant } from "@/lib/tenant/session-client"
import { EyeClosed, EyeIcon } from "lucide-react"

export default function WorkspaceLoginPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const slug = (params.slug as string) || ""
  const next = searchParams.get("next")
  const ott = searchParams.get("ott")
  const errorParam = searchParams.get("error")
  const switchRequired = searchParams.get("switch") === "1"

  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(
    switchRequired
      ? "This session belongs to a different workspace. Sign in again for this workspace."
      : errorParam === "unauthorized"
        ? "You do not have permission to access that role panel."
        : null,
  )

  // One-time-token handoff from the apex sign-in page. Verifying the token
  // sets a session cookie on this host, then we continue to the dashboard.
  // The ref guard keeps React StrictMode's double-effect from consuming the
  // single-use token twice.
  const handoffStarted = React.useRef(false)
  React.useEffect(() => {
    if (!ott || handoffStarted.current) return
    handoffStarted.current = true
    setPending(true)
    void (async () => {
      const res = await authClient.oneTimeToken.verify({ token: ott })
      if (res?.error) {
        setPending(false)
        setError("This sign-in link has expired. Please sign in below.")
        window.history.replaceState(null, "", window.location.pathname)
        return
      }

      const binding = await bindSessionToTenant(slug)
      if (binding.error) {
        await authClient.signOut()
        setPending(false)
        setError(binding.error)
        window.history.replaceState(null, "", window.location.pathname)
        return
      }

      window.history.replaceState(null, "", window.location.pathname)
      window.location.href = safeNextPath(next) ?? "/admin"
    })()
  }, [ott, next, slug])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setPending(true)

    try {
      const res = await authClient.signIn.email({
        email: email.trim(),
        password,
      })

      if (res.error) {
        throw new Error(res.error.message || "Invalid credentials")
      }

      toast.success("Welcome back!")

      // Every sign-in is bound to this host's workspace when the account is a
      // member. Invitees may sign in before membership exists so they can
      // accept the invitation; panel guards still deny workspace data.
      const binding = await bindSessionToTenant(slug)
      if (binding.error) {
        await authClient.signOut()
        throw new Error(binding.error)
      }

      const safeNext = safeNextPath(next)
      if (safeNext) {
        window.location.href = safeNext
        return
      }

      // Route to admin by default; role layout will check role permissions
      window.location.href = "/admin"
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to sign in"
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
            <div className="size-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold uppercase">
              {slug[0] || "W"}
            </div>
            <span className="capitalize">{slug.replace(/-/g, " ")} Workspace</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Staff Login</h1>
          <p className="text-sm text-muted-foreground">
            Sign in to access your assigned role panel (/admin, /manager, /waiter, /kitchen).
          </p>
        </div>

        {error && (
          <div className="text-xs rounded-xl px-3 py-2 bg-destructive/10 text-destructive border border-destructive/20">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="staff@restaurant.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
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
            {pending ? "Signing in…" : "Sign In to Workspace"}
          </Button>
        </form>

        <div className="space-y-3 pt-2 text-xs text-muted-foreground text-center border-t border-border">
          <div>
            Need an account in this workspace?{" "}
            <Link
              href="/signup"
              className="text-foreground hover:underline font-semibold"
            >
              Sign Up
            </Link>
          </div>
          <div>
            <Link href="/" className="text-muted-foreground hover:text-foreground">
              ← Return to customer site
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
