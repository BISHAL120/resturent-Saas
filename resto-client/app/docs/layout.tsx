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
  title: "RestoOS — Documentation",
  description:
    "Product documentation for the RestoOS restaurant platform: guest storefront, Admin, Manager, Waiter and Kitchen dashboards, demo credentials and the versioned API.",
  openGraph: {
    title: "RestoOS — Documentation",
    description:
      "Guest storefront, four role dashboards and the versioned API. Demo credentials included.",
  },
}

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
