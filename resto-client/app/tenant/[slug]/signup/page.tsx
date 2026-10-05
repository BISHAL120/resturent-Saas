"use client"

import * as React from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { EyeClosed, EyeIcon } from "lucide-react"
import { registerWorkspaceStaffAction } from "./actions"

const AVAILABLE_ROLES = [
  { id: "Waiter", label: "Waiter", description: "Front-of-house order taking and table service" },
  { id: "Kitchen", label: "Kitchen", description: "Kitchen display system (KDS) & food prep" },
]

export default function WorkspaceSignupPage() {
  const params = useParams()
  const router = useRouter()
  const slug = (params.slug as string) || ""

  const [name, setName] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [initialRole, setInitialRole] = React.useState("Waiter")
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setPending(true)

    try {
      const res = await registerWorkspaceStaffAction({
        slug,
        name: name.trim(),
        email: email.trim(),
        password,
        initialRole,
      })

      if (res.success) {
        toast.success(`Account created with role: ${initialRole}! Please sign in.`)
        router.push("/login")
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to register account"
      setError(msg)
      toast.error(msg)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-md space-y-6 bg-card border border-border p-8 rounded-2xl shadow-sm">
        <div className="space-y-2 text-center">
          <Link href="/" className="inline-flex items-center gap-2 font-bold text-lg">
            <div className="size-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold uppercase">
              {slug[0] || "W"}
            </div>
            <span className="capitalize">{slug.replace(/-/g, " ")} Workspace</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Join Workspace</h1>
          <p className="text-sm text-muted-foreground">
            Create an account directly in this workspace.
          </p>
        </div>

        {error && (
          <div className="text-xs rounded-xl px-3 py-2 bg-destructive/10 text-destructive border border-destructive/20">
            {error}
          </div>
        )}

        <form onSubmit={handleSignup} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Full Name</Label>
            <Input
              id="name"
              required
              placeholder="Alex Morgan"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="alex@restaurant.com"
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
                autoComplete="new-password"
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

          <div className="space-y-1.5 pt-1">
            <Label>Your Role</Label>
            <p className="text-[11px] text-muted-foreground">
              Manager and Admin access is granted by a workspace Admin.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {AVAILABLE_ROLES.map((r) => {
                const isSelected = initialRole === r.id
                return (
                  <button
                    type="button"
                    key={r.id}
                    onClick={() => setInitialRole(r.id)}
                    className={`flex flex-col text-left p-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                      isSelected
                        ? "border-primary bg-primary/5 ring-2 ring-primary/20 font-semibold"
                        : "border-border bg-card hover:bg-muted/30"
                    }`}
                  >
                    <span>{r.label}</span>
                    <span className="text-[10px] text-muted-foreground font-normal line-clamp-1">
                      {r.description}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <Button type="submit" className="w-full rounded-xl" size="lg" disabled={pending}>
            {pending ? "Creating account…" : "Create Account & Join"}
          </Button>
        </form>

        <div className="space-y-3 pt-2 text-xs text-muted-foreground text-center border-t border-border">
          <div>
            Already have an account?{" "}
            <Link
              href="/login"
              className="text-foreground hover:underline font-semibold"
            >
              Sign In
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
