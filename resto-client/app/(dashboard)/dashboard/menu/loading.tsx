/**
 * Menu loading skeleton — two-column layout (categories + items).
 */
export default function MenuLoading() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="h-7 w-20 rounded bg-muted animate-pulse" />
        <div className="h-9 w-28 rounded-xl bg-muted animate-pulse" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4">
        <div className="rounded-2xl bg-card border border-border p-2 space-y-1">
          <div className="h-4 w-20 rounded bg-muted animate-pulse mx-2 my-1.5" />
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-8 w-full rounded-xl bg-muted animate-pulse"
            />
          ))}
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="h-9 flex-1 rounded-xl bg-muted animate-pulse" />
            <div className="h-4 w-16 rounded bg-muted animate-pulse" />
          </div>

          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl bg-card border border-border p-3 flex items-center gap-3"
            >
              <div className="size-12 rounded-xl bg-muted animate-pulse" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/3 rounded bg-muted animate-pulse" />
                <div className="h-3 w-1/2 rounded bg-muted animate-pulse" />
              </div>
              <div className="h-5 w-20 rounded-full bg-muted animate-pulse" />
              <div className="h-8 w-16 rounded-xl bg-muted animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
