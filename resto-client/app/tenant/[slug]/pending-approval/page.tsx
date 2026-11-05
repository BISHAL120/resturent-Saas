import Link from "next/link"

import { SignOutButton } from "@/components/identity/sign-out-button"
import { Badge } from "@/components/ui/badge"

export const metadata = {
  title: "Account pending approval",
}

export default function PendingApprovalPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-8 text-center">
        <Badge variant="secondary" className="mx-auto">
          Awaiting approval
        </Badge>
        <h1 className="text-xl font-bold tracking-tight">
          Your account is pending approval
        </h1>
        <p className="text-sm text-muted-foreground">
          A workspace Admin needs to activate your account before you can open
          the staff panels or view workspace data. Ask your manager to approve
          you from Staff roles, then sign in again.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Link
            href="/login"
            className="text-sm font-semibold text-foreground hover:underline"
          >
            Back to sign in
          </Link>
          <SignOutButton />
        </div>
      </div>
    </div>
  )
}
