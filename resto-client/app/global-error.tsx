/**
 * Global error boundary — last-resort fallback for catastrophic errors
 * that crash the root layout itself.
 *
 * `app/error.tsx` only handles errors from within its own segment. If
 * the root layout fails, Next.js renders `app/global-error.tsx`
 * instead. This file must include its own `<html>` and `<body>`
 * because the layout above it is gone.
 *
 * Keep this lean — no providers, no theme, no client components beyond
 * a tiny inline button. Tailwind classes may not apply if globals.css
 * hasn't loaded, so we rely on inline styles for the chrome.
 */
"use client"

import * as React from "react"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  React.useEffect(() => {
    // eslint-disable-next-line no-console
    console.error("[global-error]", error)
  }, [error])

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily:
            "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          background: "#f8fafc",
          color: "#0f172a",
          padding: "24px",
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: "100%",
            background: "white",
            border: "1px solid #e2e8f0",
            borderRadius: 16,
            padding: "32px 24px",
            textAlign: "center",
            boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
          }}
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: "#ffe4e6",
              color: "#9f1239",
              display: "grid",
              placeItems: "center",
              margin: "0 auto 12px",
              fontSize: 18,
            }}
            aria-hidden
          >
            !
          </div>
          <h1 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>
            Something went wrong
          </h1>
          <p
            style={{
              fontSize: 13,
              color: "#64748b",
              margin: "8px 0 16px",
              lineHeight: 1.5,
            }}
          >
            {error.message || "An unexpected error broke this page."}
          </p>
          {error.digest && (
            <p
              style={{
                fontSize: 11,
                color: "#94a3b8",
                fontFamily: "ui-monospace, SFMono-Regular, monospace",
                margin: "0 0 16px",
              }}
            >
              digest · {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={() => reset()}
            style={{
              appearance: "none",
              border: "1px solid #e2e8f0",
              background: "white",
              borderRadius: 12,
              padding: "8px 16px",
              fontSize: 12,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}
