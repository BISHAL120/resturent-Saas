"use client"

/**
 * Minimal theme provider — toggles a `class` attribute on `<html>`
 * (either `dark` or nothing) and persists the choice in localStorage.
 *
 * Why this exists instead of `next-themes`:
 *   Next.js 16's strict RSC check raises a console warning whenever a
 *   `<script>` is emitted from a React component, which `next-themes`
 *   does internally for its no-flash behavior. We don't need that
 *   script — the root layout already sets sensible defaults and we
 *   accept one frame of light-theme on first paint in exchange for a
 *   clean console. The D-key hotkey + theme toggle in the dashboard
 *   still work because we read/write the same `class` attribute that
 *   our Tailwind v4 `@variant dark` selector watches.
 *
 * Pair with a tiny inline script in `app/layout.tsx` (rendered via
 * `<Script strategy="beforeInteractive">` if you want zero FOIT, but
 * it's optional).
 */

import * as React from "react"

type Theme = "light" | "dark"

type ThemeContextValue = {
  theme: Theme
  resolvedTheme: Theme
  setTheme: (next: Theme | ((prev: Theme) => Theme)) => void
  toggle: () => void
}

const STORAGE_KEY = "theme"

const ThemeContext = React.createContext<ThemeContextValue | null>(null)

function readInitial(): Theme {
  if (typeof window === "undefined") return "light"
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY) as Theme | null
    if (stored === "light" || stored === "dark") return stored
  } catch {
    // localStorage unavailable (Safari private mode, etc.) — fall through
  }
  if (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark"
  }
  return "light"
}

function applyToHtml(theme: Theme) {
  if (typeof document === "undefined") return
  const root = document.documentElement
  if (theme === "dark") {
    root.classList.add("dark")
    root.style.colorScheme = "dark"
  } else {
    root.classList.remove("dark")
    root.style.colorScheme = "light"
  }
}

export function ThemeProvider({
  children,
  defaultTheme = "light",
}: {
  children: React.ReactNode
  /** Initial theme used before localStorage / system preference is read on the client. */
  defaultTheme?: Theme
}) {
  const [theme, setThemeState] = React.useState<Theme>(defaultTheme)
  const [resolvedTheme, setResolvedTheme] =
    React.useState<Theme>(defaultTheme)

  // Read the saved theme once on mount so we honor prior choices.
  React.useEffect(() => {
    const initial = readInitial()
    setThemeState(initial)
    setResolvedTheme(initial)
    applyToHtml(initial)
  }, [])

  // Watch system preference changes while the user is on `auto`/unset.
  React.useEffect(() => {
    if (typeof window.matchMedia !== "function") return
    const mql = window.matchMedia("(prefers-color-scheme: dark)")
    const onChange = () => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY)
        // Only follow system if user hasn't explicitly chosen.
        if (!stored) {
          const next: Theme = mql.matches ? "dark" : "light"
          setThemeState(next)
          setResolvedTheme(next)
          applyToHtml(next)
        }
      } catch {
        // ignore
      }
    }
    mql.addEventListener("change", onChange)
    return () => mql.removeEventListener("change", onChange)
  }, [])

  const setTheme = React.useCallback(
    (next: Theme | ((prev: Theme) => Theme)) => {
      setThemeState((prev) => {
        const value =
          typeof next === "function" ? (next as (p: Theme) => Theme)(prev) : next
        setResolvedTheme(value)
        applyToHtml(value)
        try {
          localStorage.setItem(STORAGE_KEY, value)
        } catch {
          // ignore
        }
        return value
      })
    },
    [],
  )

  const toggle = React.useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"))
  }, [setTheme])

  const value = React.useMemo<ThemeContextValue>(
    () => ({ theme, resolvedTheme, setTheme, toggle }),
    [theme, resolvedTheme, setTheme, toggle],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = React.useContext(ThemeContext)
  if (!ctx) {
    // Render outside provider — return a noop set so SSR / preview pages
    // that don't wrap in <ThemeProvider> still work.
    return {
      theme: "light" as Theme,
      resolvedTheme: "light" as Theme,
      setTheme: () => {},
      toggle: () => {},
    }
  }
  return ctx
}

// ────────────────────────────────────────────────────────────────────────
// Optional: pre-hydration script that reads localStorage and sets the
// `class` on <html> before React renders. Drop this into `app/layout.tsx`
// with <Script strategy="beforeInteractive"> if you want zero-flash.
// ────────────────────────────────────────────────────────────────────────

export const PRE_HYDRATION_THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}if(t==='dark'){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}else{document.documentElement.classList.remove('dark');document.documentElement.style.colorScheme='light';}}catch(e){}})();`
