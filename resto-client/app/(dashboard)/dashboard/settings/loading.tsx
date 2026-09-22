/**
 * Settings loading skeleton — tab strip + form fields.
 */
export default function SettingsLoading() {
  return (
    <div className="space-y-4">
      <div className="h-7 w-20 rounded bg-muted animate-pulse" />

      <div className="flex items-center gap-1.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-8 w-24 rounded-lg bg-muted animate-pulse"
          />
        ))}
      </div>

      <div className="rounded-2xl bg-card border border-border p-4 max-w-xl space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <div className="h-3 w-16 rounded bg-muted animate-pulse" />
            <div className="h-9 w-full rounded-xl bg-muted animate-pulse" />
          </div>
        ))}
        <div className="flex justify-end pt-1">
          <div className="h-9 w-32 rounded-xl bg-muted animate-pulse" />
        </div>
      </div>
    </div>
  )
}
