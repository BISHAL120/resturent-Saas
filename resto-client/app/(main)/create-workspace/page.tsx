"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { PLANS, type PlanId } from "@/lib/plans"
import { slugify, validateSlug, ROOT_DOMAIN, tenantUrl, type SlugCheck } from "@/lib/tenant/domain"
import { EyeClosed, EyeIcon } from "lucide-react"

export default function CreateWorkspacePage() {
  const [selectedPlan, setSelectedPlan] = React.useState<PlanId>("Growth")
  const [workspaceName, setWorkspaceName] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [slug, setSlug] = React.useState("")
  const [isSlugManual, setIsSlugManual] = React.useState(false)

  // Account details if creating user account during workspace setup
  const [name, setName] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")

  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  function handleNameChange(val: string) {
    setWorkspaceName(val)
    if (!isSlugManual) {
      setSlug(slugify(val))
    }
  }

  function handleSlugChange(val: string) {
    setIsSlugManual(true)
    setSlug(val.toLowerCase().replace(/[^a-z0-9-]/g, ""))
  }

  const slugCheck: SlugCheck = slug ? validateSlug(slug) : { ok: true }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!slugCheck.ok) {
      setError(slugCheck.reason)
      return
    }

    setPending(true)

    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: workspaceName.trim(),
          slug: slug.trim(),
          plan: selectedPlan,
          userName: name.trim(),
          email: email.trim(),
          password,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.message || "Failed to create workspace")
      }

      toast.success(`Workspace "${workspaceName}" created! Redirecting to workspace login...`)

      // Redirect directly to the workspace subdomain login page per specs:
      // https://acme.yourapp.com/login (or http://acme.localhost:3000/login)
      window.location.href = tenantUrl(data.workspace.slug, "/login")
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong"
      setError(msg)
      toast.error(msg)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-xl">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2 font-bold text-xl">
            <div className="size-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold">
              R
            </div>
            <span>RestoPlatform</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Create Your Restaurant Workspace
          </h1>
          <p className="text-sm text-muted-foreground">
            Get your own isolated website and subdomain for admin, manager, waiter, and kitchen staff.
          </p>
        </div>

        <div className="mt-8 bg-card border border-border py-8 px-6 shadow-sm rounded-2xl sm:px-10 space-y-6">
          {/* Plan selection */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              1. Select Subscription Tier (14-Day Free Trial)
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {PLANS.map((plan) => {
                const isSelected = selectedPlan === plan.id
                return (
                  <button
                    type="button"
                    key={plan.id}
                    onClick={() => setSelectedPlan(plan.id)}
                    className={`flex flex-col text-left p-3 rounded-xl border transition-all cursor-pointer ${isSelected
                      ? "border-primary bg-primary/5 ring-2 ring-primary/20 shadow-xs"
                      : "border-border bg-card hover:bg-muted/30"
                      }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-semibold text-xs text-foreground">{plan.name}</span>
                      {plan.highlighted && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
                          Popular
                        </Badge>
                      )}
                    </div>
                    <div className="mt-1 text-sm font-bold text-foreground">
                      ${plan.priceMonthly}<span className="text-[11px] font-normal text-muted-foreground">/mo</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1 line-clamp-1">
                      {plan.tagline}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Workspace Info */}
            <div className="space-y-3 pt-2">
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                2. Workspace &amp; Subdomain Details
              </Label>

              <div className="space-y-1.5">
                <Label htmlFor="workspaceName">Restaurant / Business Name</Label>
                <Input
                  id="workspaceName"
                  required
                  placeholder="e.g. Acme Bistro, Bella Italia"
                  value={workspaceName}
                  onChange={(e) => handleNameChange(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="slug">Unique Subdomain</Label>
                <div className="flex items-center rounded-xl border border-border bg-muted/30 px-3 py-1 focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary">
                  <input
                    id="slug"
                    required
                    className="bg-transparent border-0 outline-none flex-1 text-sm font-mono text-foreground placeholder:text-muted-foreground"
                    placeholder="acme"
                    value={slug}
                    onChange={(e) => handleSlugChange(e.target.value)}
                  />
                  <span className="text-xs text-muted-foreground font-mono">
                    .{ROOT_DOMAIN}
                  </span>
                </div>
                {!slugCheck.ok && (
                  <p className="text-[11px] text-destructive">{slugCheck.reason}</p>
                )}
                {slugCheck.ok && slug && (
                  <p className="text-[11px] text-muted-foreground font-mono">
                    Workspace URL: http://{slug}.{ROOT_DOMAIN}
                  </p>
                )}
              </div>
            </div>

            {/* Account Credentials */}
            <div className="space-y-3 pt-2">
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                3. Admin Owner Account
              </Label>

              <div className="space-y-1.5">
                <Label htmlFor="name">Your Name</Label>
                <Input
                  id="name"
                  required
                  placeholder="Jane Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Work Email</Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    placeholder="owner@acme.com"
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
                      minLength={8}
                      placeholder="8+ characters"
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
              </div>
            </div>

            {error && (
              <div className="text-xs rounded-xl px-3 py-2 bg-destructive/10 text-destructive border border-destructive/20">
                {error}
              </div>
            )}

            <Button
              type="submit"
              className="w-full rounded-xl"
              size="lg"
              disabled={pending || !slugCheck.ok}
            >
              {pending ? "Creating your workspace…" : "Create Workspace & Start Free Trial"}
            </Button>

            <p className="text-[11px] text-muted-foreground text-center">
              You will be redirected to your workspace subdomain login at <strong>{slug || "acme"}.{ROOT_DOMAIN}/login</strong>.
            </p>
          </form>

          <div className="text-xs text-muted-foreground text-center border-t border-border pt-4">
            Already have a workspace?{" "}
            <Link
              href="/sign-in"
              className="text-foreground hover:underline font-semibold"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
