/**
 * Sign-up + tenant onboarding page.
 *
 * Single-step: collects personal + tenant info, then calls the
 * `POST /api/signup/organization` endpoint which creates (in one tx):
 *   - Better Auth User + email/password Account
 *   - Better Auth Organization + first Member (owner)
 *   - app Organization (id matched), first Branch, first Employee
 *
 * On success, signs in the user and navigates to `/dashboard`.
 */
"use client"

import * as React from "react"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { extractErrorMessage, api } from "@/lib/api/client"
import { authClient } from "@/lib/auth-client"

export default function SignUpPage() {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()
  const [error, setError] = React.useState<string | null>(null)

  const [name, setName] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [orgName, setOrgName] = React.useState("")
  const [branchName, setBranchName] = React.useState("Downtown")

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    startTransition(async () => {
      try {
        // 1) Server-side transaction: creates user + tenant.
        const data = await api.post<{
          userId: string
          organizationId: string
          branchId: string
        }>("/api/signup/organization", {
          name: name.trim(),
          email: email.trim(),
          password,
          organizationName: orgName.trim(),
          branchName: branchName.trim() || "Main",
        })

        // 2) Sign the new user in via Better Auth (cookies set here).
        const signInRes = await authClient.signIn.email({
          email: email.trim(),
          password,
        })
        if ("error" in signInRes && signInRes.error) {
          throw new Error(signInRes.error.message ?? "Could not sign in")
        }

        // 3) Activate the tenant.
        await authClient.organization.setActive({
          organizationId: data.organizationId,
        })

        toast.success(`Welcome to ${orgName}`)
        router.replace("/dashboard")
        router.refresh()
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
          Create your restaurant
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          One tenant, one admin account, one branch. You can add branches
          and teammates later from Settings.
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5 col-span-2">
            <Label htmlFor="orgName">Restaurant name</Label>
            <Input
              id="orgName"
              required
              placeholder="Saffron & Salt"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 col-span-2">
            <Label htmlFor="branchName">First branch</Label>
            <Input
              id="branchName"
              required
              placeholder="Downtown"
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5 col-span-2">
            <Label htmlFor="name">Your name</Label>
            <Input
              id="name"
              required
              placeholder="Aarav Khan"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 col-span-2">
            <Label htmlFor="email">Work email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 col-span-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="8+ characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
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
          {pending ? "Creating tenant…" : "Create tenant"}
        </Button>

        <p className="text-[11px] text-muted-foreground text-center">
          By continuing you agree to your organization&apos;s terms of
          service. Your account is a staff account on this restaurant.
        </p>
      </form>

      <div className="text-[12px] text-muted-foreground text-center">
        Already have an account?{" "}
        <Link
          href="/sign-in"
          className="text-foreground hover:underline font-medium"
        >
          Sign in
        </Link>
      </div>
    </div>
  )
}
