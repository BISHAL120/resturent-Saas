"use client"

/**
 * DataTable — slim, dependency-free table styled to match Elera.
 *
 * We don't use @tanstack/react-table here because:
 *   - Our needs are minimal (column defs, optional sort, row click, empty
 *     state) — TanStack's v9 generic gymnastics + the legacy subpath
 *     quirks added friction without value.
 *   - Server-side filtering / pagination already happens via query params,
 *     so a full TanStack instance would over-engineer the typical page.
 *
 * Usage:
 *   <DataTable
 *     columns={[
 *       { id: "reference", header: "Ref", cell: (r) => r.publicReference },
 *       { id: "total", header: "Total", align: "right",
 *         cell: (r) => formatMoney(r.total) },
 *     ]}
 *     rows={items}
 *     onRowClick={(r) => setOpen(r.id)}
 *     emptyState={<EmptyState .../>}
 *     defaultSort={{ id: "placedAt", dir: "desc" }}
 *   />
 */
import * as React from "react"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { cn } from "@/lib/utils"

import { EmptyState } from "./empty-state"

export type DataTableColumn<T> = {
  id: string
  header: React.ReactNode
  cell: (row: T, idx: number) => React.ReactNode
  /** Right-align numeric columns. */
  align?: "left" | "right" | "center"
  /** CSS className applied to the <td>. */
  className?: string
  /** CSS className applied to the <th>. */
  headerClassName?: string
  /** Disable sort on this column. Default: sortable. */
  disableSort?: boolean
  /** Optional sort accessor — string comparison of `String(value)`. */
  sortValue?: (row: T) => string | number | Date | null | undefined
}

export type DataTableSort = { id: string; dir: "asc" | "desc" }

export function DataTable<T>({
  columns,
  rows,
  getRowId,
  onRowClick,
  emptyState,
  loading = false,
  rowClassName,
  className,
  defaultSort,
}: {
  columns: ReadonlyArray<DataTableColumn<T>>
  rows: ReadonlyArray<T>
  /** Stable id extractor; defaults to row index. */
  getRowId?: (row: T, idx: number) => string
  onRowClick?: (row: T) => void
  emptyState?: React.ReactNode
  loading?: boolean
  rowClassName?: (row: T, idx: number) => string | undefined
  className?: string
  defaultSort?: DataTableSort
}) {
  const [sort, setSort] = React.useState<DataTableSort | null>(
    defaultSort ?? null,
  )

  const sortedRows = React.useMemo(() => {
    if (!sort) return rows as T[]
    const col = columns.find((c) => c.id === sort.id)
    if (!col?.sortValue) return rows as T[]
    const acc = col.sortValue
    const dir = sort.dir === "asc" ? 1 : -1
    const out = [...(rows as T[])]
    out.sort((a, b) => {
      const av = acc(a)
      const bv = acc(b)
      if (av == null && bv == null) return 0
      if (av == null) return 1
      if (bv == null) return -1
      if (av instanceof Date && bv instanceof Date) {
        return (av.getTime() - bv.getTime()) * dir
      }
      if (typeof av === "number" && typeof bv === "number") {
        return (av - bv) * dir
      }
      return String(av).localeCompare(String(bv)) * dir
    })
    return out
  }, [rows, sort, columns])

  if (!loading && rows.length === 0) {
    return (
      <div
        className={cn(
          "rounded-2xl bg-card border border-border p-6",
          className,
        )}
      >
        {emptyState ?? (
          <EmptyState
            icon={<DefaultEmptyIcon />}
            title="Nothing here yet"
            description="Data will appear here as soon as it's available."
          />
        )}
      </div>
    )
  }

  return (
    <div
      className={cn(
        "rounded-2xl bg-card border border-border overflow-hidden",
        className,
      )}
    >
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map((c) => {
              const isSorted = sort?.id === c.id
              const sortable = !c.disableSort && !!c.sortValue
              return (
                <TableHead
                  key={c.id}
                  className={cn(
                    "h-9 px-3 text-[11px] font-medium text-muted-foreground uppercase tracking-wide",
                    c.align === "right" && "text-right",
                    c.align === "center" && "text-center",
                    c.headerClassName,
                  )}
                >
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() =>
                        setSort((prev) => {
                          if (prev?.id !== c.id)
                            return { id: c.id, dir: "asc" }
                          if (prev.dir === "asc")
                            return { id: c.id, dir: "desc" }
                          return null
                        })
                      }
                      className={cn(
                        "inline-flex items-center gap-1 hover:text-foreground transition-colors",
                        c.align === "right" && "flex-row-reverse",
                        c.align === "center" && "mx-auto",
                      )}
                    >
                      <span>{c.header}</span>
                      <span aria-hidden className="text-[9px]">
                        {isSorted ? (sort?.dir === "asc" ? "▲" : "▼") : "↕"}
                      </span>
                    </button>
                  ) : (
                    c.header
                  )}
                </TableHead>
              )
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <TableRow key={`sk-${i}`} className="hover:bg-transparent">
                {columns.map((c) => (
                  <TableCell key={c.id} className="h-10 px-3">
                    <div className="h-3 w-20 rounded bg-muted animate-pulse" />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            sortedRows.map((r, idx) => {
              const cls = rowClassName?.(r, idx)
              const id = getRowId ? getRowId(r, idx) : String(idx)
              return (
                <TableRow
                  key={id}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                  className={cn(
                    "cursor-default",
                    onRowClick && "cursor-pointer",
                    cls,
                  )}
                >
                  {columns.map((c) => (
                    <TableCell
                      key={c.id}
                      className={cn(
                        "px-3 py-2.5 align-middle text-[13px] text-foreground",
                        c.align === "right" && "text-right tabular-nums",
                        c.align === "center" && "text-center",
                        c.className,
                      )}
                    >
                      {c.cell(r, idx)}
                    </TableCell>
                  ))}
                </TableRow>
              )
            })
          )}
        </TableBody>
      </Table>
    </div>
  )
}

function DefaultEmptyIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
    >
      <path d="M2 5h12M2 9h12M2 13h12" strokeLinecap="round" />
    </svg>
  )
}
