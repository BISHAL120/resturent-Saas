/**
 * Auth pages layout.
 *
 * Wraps sign-in / sign-up / invitations/accept in a centered
 * Elera card on the canvas. Includes a brand chip in the top-left.
 *
 * Used by:
 *   app/(auth)/sign-in/page.tsx
 *   app/(auth)/sign-up/page.tsx
 *
 * Note: the `app/invitations/accept/page.tsx` route is intentionally
 * outside this group so the brand at the top still shows but the
 * page can opt into its own layout if needed.
 */
import Link from "next/link"

import { EleraCard } from "@/components/dashboard/elera-shell"

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Top bar */}
      <header className="px-8 py-5 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="size-7 rounded-lg bg-primary grid place-items-center">
            <svg
              className="size-4 text-primary-foreground"
              viewBox="0 0 16 16"
              fill="currentColor"
              aria-hidden
            >
              <circle cx="3" cy="3" r="1.6" />
              <circle cx="13" cy="3" r="1.6" />
              <circle cx="8" cy="8" r="1.6" />
              <circle cx="3" cy="13" r="1.6" />
              <circle cx="13" cy="13" r="1.6" />
            </svg>
          </div>
          <div className="text-[16px] font-semibold tracking-tight">
            Saffron &amp; Salt
          </div>
        </Link>
        <Link
          href="/"
          className="text-[12px] text-muted-foreground hover:text-foreground"
        >
          ← Back to storefront
        </Link>
      </header>

      {/* Centered card */}
      <main className="flex-1 flex items-center justify-center px-6 pb-16">
        <EleraCard className="w-full max-w-md p-8">{children}</EleraCard>
      </main>

      <footer className="px-8 py-4 text-[11px] text-muted-foreground text-center">
        Operations dashboard · v1
      </footer>
    </div>
  )
}
