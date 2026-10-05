/**
 * Customers loading skeleton — search bar + table rows.
 */
export default function CustomersLoading() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="h-7 w-24 rounded bg-muted animate-pulse" />
        <div className="h-9 w-32 rounded-xl bg-muted animate-pulse" />
      </div>

      <div className="flex items-center gap-2">
        <div className="h-9 max-w-md w-72 rounded-xl bg-muted animate-pulse" />
        <div className="h-4 w-24 rounded bg-muted animate-pulse" />
      </div>

      <div className="rounded-2xl bg-card border border-border p-3 space-y-2">
        <div className="grid grid-cols-6 gap-3 px-2 py-1.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-3 w-16 rounded bg-muted animate-pulse" />
          ))}
        </div>
        {Array.from({ length: 10 }).map((_, i) => (
          <div
            key={i}
            className="grid grid-cols-6 gap-3 px-2 py-3 border-t border-border"
          >
            <div className="h-4 w-28 rounded bg-muted animate-pulse" />
            <div className="h-4 w-20 rounded bg-muted animate-pulse" />
            <div className="h-4 w-32 rounded bg-muted animate-pulse" />
            <div className="h-4 w-24 rounded bg-muted animate-pulse" />
            <div className="h-5 w-16 rounded-full bg-muted animate-pulse" />
            <div className="h-4 w-16 rounded bg-muted animate-pulse justify-self-end" />
          </div>
        ))}
      </div>
    </div>
  )
}
