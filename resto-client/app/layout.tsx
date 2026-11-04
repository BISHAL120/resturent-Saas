import "./globals.css"

import { Providers } from "@/app/providers"

import type { Viewport } from "next"

export const metadata = {
  // Tenant pages override this with the workspace name (see
  // app/tenant/[slug]/layout.tsx `generateMetadata`).
  title: "RestoPlatform — Restaurant Operations Platform",
  description:
    "Multi-tenant restaurant platform with dedicated admin, manager, waiter and kitchen workspaces.",
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Pinch zoom stays available (WCAG 1.4.4) — customer menus are read on
  // phones and guests must be able to zoom.
  maximumScale: 5,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className="antialiased font-sans"
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}