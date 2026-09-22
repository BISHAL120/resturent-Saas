/**
 * SuspenseBoundary — wraps a child in an error boundary + suspense.
 *
 * Use when a client tree (e.g. a heavy dashboard panel) should render
 * its own skeleton while data resolves and its own error UI when the
 * fetch throws, without bubbling up to the segment-level error.tsx
 * (which would unmount the rest of the page).
 *
 * Error boundary must be a class component because React doesn't
 * support `componentDidCatch` from function components.
 */
"use client"

import * as React from "react"

import { Button } from "@/components/ui/button"

type Props = {
  children: React.ReactNode
  /** Rendered while child is suspending. Default = subtle skeleton. */
  fallback?: React.ReactNode
  /** Optional label so error UIs can identify which panel failed. */
  label?: string
  /** Custom error UI. Default = a minimal retry card. */
  renderError?: (args: { error: Error; retry: () => void }) => React.ReactNode
}

interface State {
  error: Error | null
}

class Boundary extends React.Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error) {
    // eslint-disable-next-line no-console
    console.error("[SuspenseBoundary]", this.props.label, error)
  }

  retry = () => {
    // Clearing the error state is enough to re-render children; React
    // will mount a fresh tree under the boundary because we change the
    // key on `<Boundary>` from the parent (see SuspenseBoundary).
    this.setState({ error: null })
  }

  render() {
    const { error } = this.state
    const { children, fallback, label, renderError } = this.props
    if (error) {
      if (renderError) {
        return renderError({ error, retry: this.retry })
      }
      return (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900 p-4 space-y-2">
          <div className="text-[12px] font-medium text-rose-900 dark:text-rose-200">
            {label ? `${label} failed` : "Failed to load"}
          </div>
          <div className="text-[11px] text-rose-700 dark:text-rose-300/80 line-clamp-2">
            {error.message}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={this.retry}
            className="rounded-xl mt-1"
          >
            Try again
          </Button>
        </div>
      )
    }
    return fallback ? (
      <React.Suspense fallback={fallback}>{children}</React.Suspense>
    ) : (
      children
    )
  }
}

/**
 * Outer wrapper. The `retryKey` lets the boundary remount entirely on
 * retry — this forces any client-only state inside the children to
 * reset (useful when a hook has stuck cache or a renderer is wedged).
 */
export function SuspenseBoundary(props: Props) {
  const [retryKey, setRetryKey] = React.useState(0)
  return (
    <Boundary
      key={retryKey}
      {...props}
      renderError={
        props.renderError
          ? (args) => (
              <>
                {props.renderError!({
                  ...args,
                  retry: () => {
                    args.retry()
                    setRetryKey((k) => k + 1)
                  },
                })}
              </>
            )
          : undefined
      }
    />
  )
}

/** Default fallback — small shimmer card. Used when no `fallback` prop. */
export function DefaultSuspenseFallback() {
  return (
    <div className="rounded-2xl bg-card border border-border p-4 space-y-2 animate-pulse">
      <div className="h-3 w-1/3 rounded bg-muted" />
      <div className="h-3 w-1/2 rounded bg-muted" />
      <div className="h-20 rounded bg-muted" />
    </div>
  )
}
