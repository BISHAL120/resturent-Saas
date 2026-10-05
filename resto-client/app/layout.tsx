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
  maximumScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="antialiased font-sans">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
