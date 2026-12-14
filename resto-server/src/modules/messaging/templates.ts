/**
 * Pure template rendering. Messages are plain text plus a deliberately simple
 * HTML body; no template engine is needed and rendering is unit-testable.
 */
import { assertMinor } from "@/lib/platform/money"

import type { MessagingTemplate } from "./contracts"
import type { RenderedMessage, TemplateData } from "./types"

const CURRENCY_LOCALE = "en-US"

/** Format integer minor units (cents/poisha) for display. */
export function formatMoney(amountMinor: number, currency: string): string {
  assertMinor(amountMinor)
  const code = currency.trim().toUpperCase() || "USD"
  try {
    return new Intl.NumberFormat(CURRENCY_LOCALE, {
      style: "currency",
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amountMinor / 100)
  } catch {
    return (amountMinor / 100).toFixed(2) + " " + code
  }
}

function text(value: unknown): string {
  if (typeof value === "string") return value.trim()
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return ""
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

function greeting(data: TemplateData): string {
  const name = text(data.name)
  return name ? "Hi " + name + "," : "Hello,"
}

function orderStatusLabel(status: string): string {
  switch (status) {
    case "accepted":
      return "accepted"
    case "ready":
      return "ready for pickup/serving"
    case "served":
      return "served"
    case "completed":
      return "completed"
    case "cancelled":
      return "cancelled"
    case "out_for_delivery":
      return "out for delivery"
    case "delivered":
      return "delivered"
    default:
      return status || "updated"
  }
}

function reservationWhen(data: TemplateData): string {
  const raw = text(data.reservationAt)
  if (!raw) return ""
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return raw
  return date.toISOString().replace("T", " ").slice(0, 16) + " UTC"
}

function layout(input: {
  heading: string
  paragraphs: string[]
  lines: string[]
}): RenderedMessage {
  const textBody = [
    ...input.paragraphs,
    ...(input.lines.length > 0 ? ["", ...input.lines] : []),
  ].join("\n")
  const htmlBody = [
    "<div>",
    ...input.paragraphs.map((line) => "<p>" + escapeHtml(line) + "</p>"),
    ...(input.lines.length > 0
      ? ["<ul>", ...input.lines.map((line) => "<li>" + escapeHtml(line) + "</li>"), "</ul>"]
      : []),
    "</div>",
  ].join("")

  return {
    subject: input.heading,
    text: input.heading + "\n\n" + textBody,
    html:
      "<h2>" +
      escapeHtml(input.heading) +
      "</h2>" +
      htmlBody +
      "<p>RestoOS</p>",
  }
}

function orderConfirmation(data: TemplateData): RenderedMessage {
  const reference = text(data.reference)
  const label = reference || "your order"
  const lines: string[] = []
  if (data.totalMinor !== undefined && data.currency !== undefined) {
    lines.push(
      "Total: " +
        formatMoney(Number(data.totalMinor), text(data.currency) || "USD"),
    )
  }
  if (text(data.channel)) lines.push("Channel: " + text(data.channel))

  return layout({
    heading: reference ? "Order " + label + " received" : "Order received",
    paragraphs: [greeting(data), "We have received your order. Thank you!"],
    lines,
  })
}

function orderStatus(data: TemplateData): RenderedMessage {
  const reference = text(data.reference)
  const label = reference || "your order"
  const status = orderStatusLabel(text(data.status))
  const lines: string[] = []
  if (text(data.note)) lines.push(text(data.note))

  return layout({
    heading: reference
      ? "Order " + label + " is " + status
      : "Your order is " + status,
    paragraphs: [
      greeting(data),
      "Your order " + label + " is now " + status + ".",
    ],
    lines,
  })
}

function reservationConfirmation(data: TemplateData): RenderedMessage {
  const reference = text(data.reference)
  const label = reference || "your reservation"
  const status = text(data.status)
  const heading =
    status === "confirmed"
      ? (reference ? "Reservation " + label : "Your reservation") + " confirmed"
      : (reference ? "Reservation " + label : "Your reservation") + " received"
  const lines: string[] = []
  const when = reservationWhen(data)
  if (when) lines.push("Time: " + when)
  if (data.partySize !== undefined) {
    lines.push("Party size: " + String(data.partySize))
  }
  if (text(data.tableLabel)) lines.push("Table: " + text(data.tableLabel))

  return layout({
    heading,
    paragraphs: [
      greeting(data),
      status === "confirmed"
        ? "Your table is confirmed. See you soon!"
        : "We received your reservation request and will confirm shortly.",
    ],
    lines,
  })
}

function paymentReceipt(data: TemplateData): RenderedMessage {
  const reference = text(data.reference) || "your order"
  const lines: string[] = []
  if (data.amountMinor !== undefined) {
    lines.push(
      "Amount paid: " +
        formatMoney(Number(data.amountMinor), text(data.currency) || "USD"),
    )
  }
  if (text(data.method)) lines.push("Method: " + text(data.method))
  if (text(data.receiptReference)) {
    lines.push("Receipt: " + text(data.receiptReference))
  }

  return layout({
    heading: "Payment receipt for " + reference,
    paragraphs: [greeting(data), "We have received your payment. Thank you!"],
    lines,
  })
}

const renderers: Record<
  MessagingTemplate,
  (data: TemplateData) => RenderedMessage
> = {
  order_confirmation: orderConfirmation,
  order_status: orderStatus,
  reservation_confirmation: reservationConfirmation,
  payment_receipt: paymentReceipt,
}

export function renderTemplate(
  template: MessagingTemplate,
  data: TemplateData = {},
): RenderedMessage {
  const render = renderers[template]
  if (!render) throw new Error("Unknown message template: " + template)
  return render(data)
}
