/**
 * Environment-driven provider selection.
 *
 * A deployment without SMTP/SMS credentials falls back to console providers so
 * the demo keeps working; nothing is sent over the network.
 */
import { env } from "@/config/env"
import { logger } from "@/core/logging/logger"

import { ConsoleEmailProvider, SmtpEmailProvider } from "./providers/email"
import { ConsoleSmsProvider, HttpSmsProvider } from "./providers/sms"
import type {
  EmailProvider,
  MessagingConfig,
  MessagingLog,
  SmsProvider,
} from "./types"

const defaultLog: MessagingLog = (entry, message) =>
  logger.info(entry, message)

export type MessagingConfigOverrides = Partial<
  Omit<MessagingConfig, "email" | "sms">
> & {
  email?: Partial<MessagingConfig["email"]>
  sms?: Partial<MessagingConfig["sms"]>
}

let overrides: MessagingConfigOverrides | null = null

function baseConfig(): MessagingConfig {
  const e = env()
  return {
    enabled: e.MESSAGING_ENABLED,
    email: {
      host: e.SMTP_HOST.trim(),
      port: e.SMTP_PORT,
      secure: e.SMTP_SECURE,
      user: e.SMTP_USER,
      pass: e.SMTP_PASS,
      from: e.SMTP_FROM.trim(),
    },
    sms: {
      provider: e.SMS_PROVIDER,
      url: e.SMS_HTTP_URL.trim(),
      apiKey: e.SMS_HTTP_API_KEY,
      from: e.SMS_HTTP_FROM.trim(),
    },
    fetch: globalThis.fetch,
    log: defaultLog,
  }
}

export function messagingConfig(): MessagingConfig {
  const base = baseConfig()
  if (!overrides) return base
  return {
    enabled: overrides.enabled ?? base.enabled,
    fetch: overrides.fetch ?? base.fetch,
    smtpTransportFactory:
      overrides.smtpTransportFactory ?? base.smtpTransportFactory,
    enqueue: overrides.enqueue ?? base.enqueue,
    email: { ...base.email, ...overrides.email },
    sms: { ...base.sms, ...overrides.sms },
    log: overrides.log ?? base.log,
  }
}

export function setMessagingConfigForTests(
  value: MessagingConfigOverrides,
): void {
  overrides = value
}

export function resetMessagingConfigForTests(): void {
  overrides = null
}

/** SMTP is only selected when both a host and a sender address are present. */
export function emailProvider(
  config: MessagingConfig = messagingConfig(),
): EmailProvider {
  if (config.email.host && config.email.from) {
    const auth =
      config.email.user && config.email.pass
        ? { user: config.email.user, pass: config.email.pass }
        : undefined
    return new SmtpEmailProvider(
      {
        host: config.email.host,
        port: config.email.port,
        secure: config.email.secure,
        auth,
        from: config.email.from,
      },
      config.smtpTransportFactory,
    )
  }
  return new ConsoleEmailProvider(config.log)
}

/** The HTTP gateway needs a URL; otherwise the console sink is used. */
export function smsProvider(
  config: MessagingConfig = messagingConfig(),
): SmsProvider {
  if (config.sms.provider === "http" && config.sms.url) {
    return new HttpSmsProvider(
      {
        url: config.sms.url,
        apiKey: config.sms.apiKey,
        from: config.sms.from,
      },
      config.fetch,
    )
  }
  return new ConsoleSmsProvider(config.log)
}
