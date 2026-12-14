import type { EmailJobPayload, SmsJobPayload } from "./contracts"
import { emailProvider, messagingConfig, smsProvider } from "./registry"
import { renderTemplate } from "./templates"

export async function sendEmail(payload: EmailJobPayload): Promise<void> {
  const config = messagingConfig()
  if (!config.enabled) return

  const message = renderTemplate(payload.template, payload.data)
  await emailProvider(config).send({
    to: payload.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  })
}

export async function sendSms(payload: SmsJobPayload): Promise<void> {
  const config = messagingConfig()
  if (!config.enabled) return

  const message = renderTemplate(payload.template, payload.data)
  await smsProvider(config).send({ to: payload.to, text: message.text })
}
