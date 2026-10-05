import { TableCard } from "./table-card"
import type { FloorSection as FloorSectionData } from "./queries/floor"

/** One floor of the restaurant — heading + table grid. */
export function FloorSection({
  section,
  startIndex = 0,
}: {
  section: FloorSectionData
  startIndex?: number
}) {
  return (
    <section className="space-y-2.5" aria-label={section.floor}>
      <div className="flex items-baseline gap-2">
        <h3 className="text-[13px] font-semibold tracking-tight">
          {section.floor}
        </h3>
        <span className="text-[11px] tabular-nums text-muted-foreground">
          {section.tables.length} table{section.tables.length === 1 ? "" : "s"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
        {section.tables.map((table, i) => (
          <TableCard key={table.id} table={table} index={startIndex + i} />
        ))}
      </div>
    </section>
  )
}
