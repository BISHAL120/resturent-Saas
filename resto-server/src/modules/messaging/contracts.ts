import { z } from "zod"

/**
 * Outbound message templates and job payloads.
 *
 * The payload carries the rendered template name plus the data needed to render
 * it, so workers stay stateless and a retry can re-render deterministically.
 */
export const MESSAGING_TEMPLATES = [
  "order_confirmation",
  "order_status",
  "reservation_confirmation",
  "payment_receipt",
] as const

export type MessagingTemplate = (typeof MESSAGING_TEMPLATES)[number]

export const templateName = z.enum(MESSAGING_TEMPLATES)

export const templateData = z.record(z.string(), z.unknown())

export const emailJobPayload = z.object({
  organizationId: z.string().min(1),
  to: z.email().max(254),
  template: templateName,
  data: templateData.default({}),
})

export const smsJobPayload = z.object({
  organizationId: z.string().min(1),
  to: z.string().min(3).max(40),
  template: templateName,
  data: templateData.default({}),
})

export type EmailJobPayload = z.infer<typeof emailJobPayload>
export type SmsJobPayload = z.infer<typeof smsJobPayload>
