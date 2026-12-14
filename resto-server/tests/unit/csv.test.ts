import { describe, expect, test } from "vitest"

import { escapeCsv, toCsv } from "@/lib/platform/csv"

describe("csv", () => {
  test("escapes commas, quotes, newlines and nulls", () => {
    expect(escapeCsv("plain")).toBe("plain")
    expect(escapeCsv("a,b")).toBe('"a,b"')
    expect(escapeCsv('say "hi"')).toBe('"say ""hi"""')
    expect(escapeCsv("line\nbreak")).toBe('"line\nbreak"')
    expect(escapeCsv(null)).toBe("")
    expect(escapeCsv(42)).toBe("42")
  })

  test("serialises a header and rows", () => {
    const csv = toCsv(
      [
        { name: "Ayesha", total: 1200 },
        { name: 'A, "B"', total: 0 },
      ],
      [
        { header: "name", value: (row) => row.name },
        { header: "total", value: (row) => row.total },
      ],
    )

    expect(csv).toBe('name,total\r\nAyesha,1200\r\n"A, ""B""",0\r\n')
  })
})
