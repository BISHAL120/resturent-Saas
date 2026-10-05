/**
 * KDS loading skeleton — shimmer tiles shaped like real tickets.
 *
 * Renders while the KDS client is hydrating / the /api/kds query is
 * pending. The page itself is fully client-rendered, so this skeleton
 * only shows during the initial server-render pass.
 */
export default function KdsLoading() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="h-7 w-20 rounded bg-muted animate-pulse" />
        <div className="h-4 w-16 rounded bg-muted animate-pulse" />
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-8 w-20 rounded-full bg-muted animate-pulse"
          />
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl bg-card border border-border p-4 space-y-2"
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-24 rounded bg-muted animate-pulse" />
              <div className="h-3 w-12 rounded bg-muted animate-pulse" />
            </div>
            <div className="h-3 w-16 rounded bg-muted animate-pulse" />
            <div className="h-12 rounded bg-muted animate-pulse" />
            <div className="flex items-center gap-2 pt-1">
              <div className="h-7 flex-1 rounded-xl bg-muted animate-pulse" />
              <div className="h-7 flex-1 rounded-xl bg-muted animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
