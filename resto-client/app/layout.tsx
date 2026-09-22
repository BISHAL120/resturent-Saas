import "./globals.css"

import { Providers } from "@/app/providers"

import type { Viewport } from "next"

export const metadata = {
  title: "Saffron & Salt — Operations",
  description: "Restaurant operations dashboard.",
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
