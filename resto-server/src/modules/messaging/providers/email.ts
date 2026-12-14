import nodemailer from "nodemailer"

import { maskEmail } from "../masking"
import type {
  EmailMessage,
  EmailProvider,
  MessagingLog,
  SmtpOptions,
  SmtpTransport,
  SmtpTransportFactory,
} from "../types"

/**
 * Development fallback: logs a masked recipient and the subject only, so a
 * local run can prove delivery without an SMTP server.
 */
export class ConsoleEmailProvider implements EmailProvider {
  readonly id = "console"

  constructor(private readonly log: MessagingLog) {}

  async send(message: EmailMessage): Promise<void> {
    this.log(
      {
        provider: this.id,
        to: maskEmail(message.to),
        subject: message.subject,
      },
      "outbound email (console provider)",
    )
  }
}

export function defaultSmtpTransportFactory(
  options: SmtpOptions,
): SmtpTransport {
  const transport = nodemailer.createTransport({
    host: options.host,
    port: options.port,
    secure: options.secure,
    auth: options.auth,
  })
  return {
    sendMail: (message) => transport.sendMail(message),
  }
}

export class SmtpEmailProvider implements EmailProvider {
  readonly id = "smtp"
  private readonly transport: SmtpTransport

  constructor(
    private readonly options: SmtpOptions,
    factory: SmtpTransportFactory = defaultSmtpTransportFactory,
  ) {
    this.transport = factory(options)
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transport.sendMail({
      from: this.options.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    })
  }
}
