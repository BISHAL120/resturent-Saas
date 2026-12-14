/**
 * CSV serialisation helpers. Values are quoted when they contain a comma,
 * quote or newline; quotes are doubled per RFC 4180.
 */
export type CsvColumn<T> = {
  header: string
  value: (row: T) => string | number | boolean | null | undefined
}

export function escapeCsv(value: unknown): string {
  if (value === null || value === undefined) return ""
  const text = String(value)
  if (/[",\r\n]/.test(text)) {
    return '"' + text.replace(/"/g, '""') + '"'
  }
  return text
}

export function toCsv<T>(rows: readonly T[], columns: readonly CsvColumn<T>[]): string {
  const header = columns.map((column) => escapeCsv(column.header)).join(",")
  const body = rows.map((row) =>
    columns.map((column) => escapeCsv(column.value(row))).join(","),
  )
  return [header, ...body].join("\r\n") + "\r\n"
}

export function stamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").slice(0, 15)
}
