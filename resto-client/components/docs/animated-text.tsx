"use client"

/**
 * Animated text primitives.
 *
 * We expose four reusable animations for the docs page:
 *   - <SplitText>        → char-by-char fade + Y slide-in
 *   - <Typewriter>       → caret-animated typewriter
 *   - <Marquee>          → continuous scroll for badges
 *   - <Reveal>           → viewport-driven opacity + Y reveal
 *
 * All of them use CSS-only animations (no GSAP dependency) so the
 * docs page can be statically rendered and stays light.
 */
import * as React from "react"

import { cn } from "@/lib/utils"

// ────────────────────────────────────────────────────────────────────────
// SPLIT TEXT — split a string into chars, animate each with a delay
// ────────────────────────────────────────────────────────────────────────

export function SplitText({
  text,
  className,
  delay = 0,
  stagger = 0.025,
  as: Tag = "span",
  charClassName,
}: {
  text: string
  className?: string
  delay?: number
  stagger?: number
  as?: React.ElementType
  charClassName?: string
}) {
  const wordChars = text.split(" ").map((word) => Array.from(word))

  return (
    <Tag className={cn("inline-block", className)} aria-label={text}>
      <span aria-hidden>
        {wordChars.map((chars, wordIndex) => {
          const start = wordChars
            .slice(0, wordIndex)
            .reduce((sum, previous) => sum + previous.length + 1, 0)

          return (
            <React.Fragment key={`${chars.join("")}-${wordIndex}`}>
              <span className="inline-block whitespace-nowrap">
                {chars.map((c, i) => (
                  <span
                    key={`${c}-${i}`}
                    className={cn(
                      "inline-block opacity-0 will-change-transform",
                      "animate-[split-up_0.6s_cubic-bezier(0.22,1,0.36,1)_forwards]",
                      charClassName
                    )}
                    style={{
                      animationDelay: `${delay + (start + i) * stagger * 1000}ms`,
                    }}
                  >
                    {c}
                  </span>
                ))}
              </span>
              {wordIndex < wordChars.length - 1 ? " " : null}
            </React.Fragment>
          )
        })}
      </span>
    </Tag>
  )
}

// ────────────────────────────────────────────────────────────────────────
// TYPEWRITER — types the text, then stops
// ────────────────────────────────────────────────────────────────────────

export function Typewriter({
  text,
  className,
  speed = 28,
  delay = 0,
  caret = true,
}: {
  text: string
  className?: string
  speed?: number // ms per char
  delay?: number // ms before typing starts
  caret?: boolean
}) {
  const [shown, setShown] = React.useState(0)
  const [started, setStarted] = React.useState(false)

  React.useEffect(() => {
    const t = setTimeout(() => setStarted(true), delay)
    return () => clearTimeout(t)
  }, [delay])

  React.useEffect(() => {
    if (!started) return
    if (shown >= text.length) return
    const t = setTimeout(() => setShown((s) => s + 1), speed)
    return () => clearTimeout(t)
  }, [shown, started, text.length, speed])

  return (
    <span className={cn("inline-flex items-baseline", className)}>
      <span aria-live="polite">{text.slice(0, shown)}</span>
      {caret && (
        <span
          aria-hidden
          className={cn(
            "ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] bg-current",
            shown < text.length ? "animate-pulse" : "animate-pulse opacity-50"
          )}
        />
      )}
      <span className="sr-only">{text}</span>
    </span>
  )
}

// ────────────────────────────────────────────────────────────────────────
// MARQUEE — horizontal infinite scroll, with edge fade
// ────────────────────────────────────────────────────────────────────────

export function Marquee({
  items,
  className,
  speed = 30,
}: {
  items: React.ReactNode[]
  className?: string
  speed?: number
}) {
  return (
    <div
      className={cn(
        "relative w-full overflow-hidden",
        "[mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]",
        className
      )}
    >
      <div
        className="flex w-max gap-6"
        style={{
          animation: `marquee ${speed}s linear infinite`,
        }}
      >
        {[...items, ...items].map((it, i) => (
          <div key={i} className="shrink-0">
            {it}
          </div>
        ))}
      </div>
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────
// REVEAL — intersection-observer driven fade + slide-up
// ────────────────────────────────────────────────────────────────────────

export function Reveal({
  children,
  className,
  delay = 0,
  y = 16,
}: {
  children: React.ReactNode
  className?: string
  delay?: number
  y?: number
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [shown, setShown] = React.useState(false)

  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setShown(true)
            obs.disconnect()
            break
          }
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className={cn(
        "reveal transition-all duration-700 ease-out will-change-transform",
        shown ? "translate-y-0 opacity-100" : "opacity-0",
        className
      )}
      style={{
        transform: shown ? "translateY(0)" : `translateY(${y}px)`,
        transitionDelay: `${delay}ms`,
      }}
    >
      {children}
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────
// FADE-IN — single-element opacity fade, used at page top
// ────────────────────────────────────────────────────────────────────────

export function FadeIn({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode
  className?: string
  delay?: number
}) {
  return (
    <div
      className={cn(
        "animate-[fade-in_0.6s_cubic-bezier(0.22,1,0.36,1)_both]",
        className
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────
// PULSE DOT — tiny accent used in live indicators
// ────────────────────────────────────────────────────────────────────────

export function PulseDot({
  className,
  color = "bg-emerald-500",
}: {
  className?: string
  color?: string
}) {
  return (
    <span className={cn("relative inline-flex items-center", className)}>
      <span
        className={cn(
          "absolute inline-flex size-full animate-[ping_1.4s_ease-in-out_infinite] rounded-full opacity-75",
          color
        )}
      />
      <span className={cn("relative inline-flex size-2 rounded-full", color)} />
    </span>
  )
}
