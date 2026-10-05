import Link from "next/link"

export default function ForbiddenPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-4 bg-card border border-border p-8 rounded-2xl shadow-sm text-center">
        <div className="size-12 rounded-full bg-destructive/10 text-destructive grid place-items-center mx-auto text-xl font-bold">
          !
        </div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Access denied
        </h1>
        <p className="text-sm text-muted-foreground">
          You do not have a role in this workspace yet. Ask a workspace Admin
          to assign one, or sign in with a different account.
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
