/**
 * Orders loading skeleton — table-style row placeholders.
 */
export default function OrdersLoading() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="h-7 w-24 rounded bg-muted animate-pulse" />
        <div className="h-9 w-32 rounded-xl bg-muted animate-pulse" />
      </div>

      <div className="flex items-center gap-1.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-8 w-20 rounded-full bg-muted animate-pulse"
          />
        ))}
      </div>

      <div className="rounded-2xl bg-card border border-border p-3 space-y-2">
        <div className="grid grid-cols-5 gap-3 px-2 py-1.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-3 w-16 rounded bg-muted animate-pulse" />
          ))}
        </div>
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="grid grid-cols-5 gap-3 px-2 py-3 border-t border-border"
          >
            <div className="h-4 w-24 rounded bg-muted animate-pulse" />
            <div className="h-4 w-16 rounded bg-muted animate-pulse" />
            <div className="h-4 w-12 rounded bg-muted animate-pulse" />
            <div className="h-4 w-20 rounded bg-muted animate-pulse" />
            <div className="h-4 w-16 rounded bg-muted animate-pulse justify-self-end" />
          </div>
        ))}
      </div>
    </div>
  )
}
