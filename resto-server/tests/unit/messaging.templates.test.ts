import { describe, expect, test } from "vitest"

import { formatMoney, renderTemplate } from "@/modules/messaging/templates"

describe("messaging templates", () => {
  test("formats integer minor units for display", () => {
    expect(formatMoney(1234, "USD")).toBe("$12.34")
    expect(formatMoney(0, "USD")).toBe("$0.00")
    expect(formatMoney(100000, "BDT")).toContain("1,000.00")
  })

  test("renders an order confirmation with reference and total", () => {
    const rendered = renderTemplate("order_confirmation", {
      name: "Ayesha",
      reference: "ORD-ABC123",
      totalMinor: 2550,
      currency: "USD",
    })

    expect(rendered.subject).toBe("Order ORD-ABC123 received")
    expect(rendered.text).toContain("Hi Ayesha,")
    expect(rendered.text).toContain("$25.50")
    expect(rendered.html).toContain("ORD-ABC123")
  })

  test("renders an order status message without totals", () => {
    const rendered = renderTemplate("order_status", {
      reference: "ORD-ABC123",
      status: "cancelled",
    })

    expect(rendered.subject).toBe("Order ORD-ABC123 is cancelled")
    expect(rendered.text).toContain("now cancelled")
    expect(rendered.text).not.toContain("$")
  })

  test("renders reservation time and party size", () => {
    const rendered = renderTemplate("reservation_confirmation", {
      reference: "res_1",
      status: "confirmed",
      reservationAt: "2026-12-24T18:30:00.000Z",
      partySize: 4,
      tableLabel: "T-4",
    })

    expect(rendered.subject).toContain("confirmed")
    expect(rendered.text).toContain("2026-12-24 18:30")
    expect(rendered.text).toContain("Party size: 4")
    expect(rendered.text).toContain("Table: T-4")
  })

  test("renders a payment receipt with the amount", () => {
    const rendered = renderTemplate("payment_receipt", {
      reference: "ORD-ABC123",
      amountMinor: 995,
      currency: "USD",
      method: "cash",
    })

    expect(rendered.subject).toContain("ORD-ABC123")
    expect(rendered.text).toContain("$9.95")
    expect(rendered.text).toContain("Method: cash")
  })

  test("escapes HTML in guest-provided values", () => {
    const rendered = renderTemplate("order_confirmation", {
      name: "<script>alert(1)</script>",
      reference: "ORD-1",
      totalMinor: 100,
      currency: "USD",
    })

    expect(rendered.html).not.toContain("<script>")
    expect(rendered.html).toContain("&lt;script&gt;")
  })

  test("uses sensible fallbacks for missing data", () => {
    const rendered = renderTemplate("order_status", {
      status: "accepted",
    })
    expect(rendered.subject).toBe("Your order is accepted")
    expect(rendered.text).toContain("Hello,")
  })
})
