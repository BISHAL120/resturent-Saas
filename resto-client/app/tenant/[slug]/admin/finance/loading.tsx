/**
 * Finance loading skeleton — KPI strip + chart placeholder + table.
 */
export default function FinanceLoading() {
  return (
    <div className="space-y-4">
      <div className="h-7 w-28 rounded bg-muted animate-pulse" />

      <div className="flex items-center gap-1.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-8 w-20 rounded-full bg-muted animate-pulse"
          />
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl bg-card border border-border p-4 space-y-2"
          >
            <div className="h-3 w-16 rounded bg-muted animate-pulse" />
            <div className="h-7 w-24 rounded bg-muted animate-pulse" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-card border border-border p-4 space-y-3">
        <div className="h-3 w-24 rounded bg-muted animate-pulse" />
        <div className="h-64 rounded bg-muted animate-pulse" />
      </div>

      <div className="rounded-2xl bg-card border border-border p-3 space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="grid grid-cols-5 gap-3 px-2 py-3 border-t border-border first:border-t-0"
          >
            {Array.from({ length: 5 }).map((_, j) => (
              <div
                key={j}
                className="h-4 w-20 rounded bg-muted animate-pulse"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
