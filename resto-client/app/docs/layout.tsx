/**
 * Docs layout.
 *
 * The docs route is public — anyone (including unauthenticated
 * visitors) should be able to read it. It bypasses the dashboard
 * layout entirely and renders the docs shell directly.
 *
 * Title + description are set in `metadata` below so the page picks
 * up a nice `<title>` and OpenGraph preview automatically.
 */
import * as React from "react"

import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Saffron & Salt — Docs",
  description:
    "Product documentation for the Saffron & Salt restaurant ops platform. Demo credentials, dashboard tour, API reference.",
  openGraph: {
    title: "Saffron & Salt — Docs",
    description:
      "Run the restaurant from one screen. Full tour, demo credentials, API reference.",
  },
}

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
