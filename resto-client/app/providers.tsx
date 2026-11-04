/**
 * Client-side providers wrapper.
 *
 * Wraps the app in:
 *   - `QueryClientProvider` for TanStack Query
 *   - `ThemeProvider` (light/dark; D-key hotkey) — from
 *     `@/components/theme-provider` which already wires the hotkey
 *   - `<Toaster />` for sonner toasts
 *   - `<TooltipProvider>` for Radix tooltips
 *
 * Used by `app/layout.tsx` so every page gets these.
 */
"use client"

import * as React from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import { usePathname } from "next/navigation"
import { Toaster } from "sonner"

import { ThemeProvider } from "@/components/theme-provider"
import { TooltipProvider } from "@/components/ui/tooltip"

export function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  // The query devtools button sits bottom-left in dev; keep it off the
  // customer storefronts (all /store-* variants) so it can't overlap the
  // mobile bottom navigation.
  const isCustomerStorefront =
    pathname === "/" ||
    (pathname?.startsWith("/cart") ?? false) ||
    (pathname?.startsWith("/checkout") ?? false) ||
    (pathname?.startsWith("/orders") ?? false)

  const [client] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // 30s default freshness — overridden per-hook for KDS (5s) etc.
            staleTime: 30 * 1000,
            // Don't refetch on every focus in dev; sensible default for prod.
            refetchOnWindowFocus: false,
          },
          mutations: {
            // Don't auto-retry mutations.
            retry: false,
          },
        },
      })
  )

  return (
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <TooltipProvider delayDuration={200}>
          {children}
          <Toaster
            richColors
            position="top-right"
            toastOptions={{
              classNames: {
                toast:
                  "rounded-xl border border-border shadow-[0_2px_8px_rgba(0,0,0,0.06)]",
              },
            }}
          />
        </TooltipProvider>
      </ThemeProvider>
      {process.env.NODE_ENV === "development" && !isCustomerStorefront && (
        <ReactQueryDevtools
          initialIsOpen={false}
          buttonPosition="bottom-left"
        />
      )}
    </QueryClientProvider>
  )
}