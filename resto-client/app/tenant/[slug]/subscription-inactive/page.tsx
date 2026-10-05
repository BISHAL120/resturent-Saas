import Link from "next/link"

export default function SubscriptionInactivePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-4 bg-card border border-border p-8 rounded-2xl shadow-sm text-center">
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Subscription inactive
        </h1>
        <p className="text-sm text-muted-foreground">
          This workspace&apos;s subscription is no longer active. Ask a
          workspace Admin to renew the plan to reopen the staff dashboards.
        </p>
        <Link
          href="/login"
          className="inline-block text-sm font-semibold text-foreground hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    </div>
  )
}
