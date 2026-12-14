import type { enqueueJob } from "@/modules/jobs/queue"

import type { MessagingTemplate } from "./contracts"

export type TemplateData = Record<string, unknown>

export type RenderedMessage = {
  subject: string
  text: string
  html: string
}

export type GuestContact = {
  name?: string | null
  email?: string | null
  phone?: string | null
}

export type EmailMessage = {
  to: string
  subject: string
  text: string
  html: string
}

export interface EmailProvider {
  readonly id: string
  send(message: EmailMessage): Promise<void>
}

export type SmsMessage = { to: string; text: string }

export interface SmsProvider {
  readonly id: string
  send(message: SmsMessage): Promise<void>
}

export type MessagingLog = (
  entry: Record<string, unknown>,
  message: string,
) => void

export type SmtpAuth = { user: string; pass: string }

export type SmtpOptions = {
  host: string
  port: number
  secure: boolean
  auth?: SmtpAuth
  from: string
}

export type SmtpMail = {
  from: string
  to: string
  subject: string
  text: string
  html: string
}

export interface SmtpTransport {
  sendMail(message: SmtpMail): Promise<unknown>
}

export type SmtpTransportFactory = (options: SmtpOptions) => SmtpTransport

export type MessagingConfig = {
  enabled: boolean
  email: {
    host: string
    port: number
    secure: boolean
    user: string
    pass: string
    from: string
  }
  sms: {
    provider: "console" | "http"
    url: string
    apiKey: string
    from: string
  }
  fetch: typeof fetch
  smtpTransportFactory?: SmtpTransportFactory
  /** Test seam: capture enqueues without touching pg-boss. */
  enqueue?: typeof enqueueJob
  log: MessagingLog
}

export type NotifyGuestInput = {
  organizationId: string
  /** Event base key, e.g. `order-confirmation:<orderId>`. */
  event: string
  template: MessagingTemplate
  contact?: GuestContact
  /** Resolve contact details from the stored order when not supplied. */
  orderId?: string
  /** Resolve contact details from the stored reservation when not supplied. */
  reservationId?: string
  data?: TemplateData
}
