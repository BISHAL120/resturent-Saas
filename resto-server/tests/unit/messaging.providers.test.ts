import { afterEach, describe, expect, test } from "vitest"

import { resetEnvCache } from "@/config/env"
import {
  ConsoleEmailProvider,
} from "@/modules/messaging/providers/email"
import {
  ConsoleSmsProvider,
  HttpSmsProvider,
} from "@/modules/messaging/providers/sms"
import { SmtpEmailProvider } from "@/modules/messaging/providers/email"
import {
  emailProvider,
  resetMessagingConfigForTests,
  setMessagingConfigForTests,
  smsProvider,
} from "@/modules/messaging/registry"
import type {
  MessagingLog,
  SmtpMail,
  SmtpOptions,
  SmtpTransport,
} from "@/modules/messaging/types"

const ENV_KEYS = [
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_SECURE",
  "SMTP_USER",
  "SMTP_PASS",
  "SMTP_FROM",
  "SMS_PROVIDER",
  "SMS_HTTP_URL",
  "SMS_HTTP_API_KEY",
  "SMS_HTTP_FROM",
]

function captureEnv(): Record<string, string | undefined> {
  return Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]))
}

function restoreEnv(saved: Record<string, string | undefined>): void {
  for (const key of ENV_KEYS) {
    const value = saved[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  resetEnvCache()
}

afterEach(() => {
  resetMessagingConfigForTests()
  resetEnvCache()
})

describe("provider selection", () => {
  test("uses console providers when SMTP and SMS are unconfigured", () => {
    const saved = captureEnv()
    for (const key of ENV_KEYS) delete process.env[key]
    resetEnvCache()

    try {
      expect(emailProvider().id).toBe("console")
      expect(smsProvider().id).toBe("console")
    } finally {
      restoreEnv(saved)
    }
  })

  test("selects SMTP when a host and sender are configured", async () => {
    const saved = captureEnv()
    const options: SmtpOptions[] = []
    const mail: SmtpMail[] = []

    process.env.SMTP_HOST = "smtp.test"
    process.env.SMTP_PORT = "2525"
    process.env.SMTP_SECURE = "true"
    process.env.SMTP_USER = "smtp-user"
    process.env.SMTP_PASS = "smtp-pass"
    process.env.SMTP_FROM = "orders@example.com"
    resetEnvCache()
    setMessagingConfigForTests({
      smtpTransportFactory: (value) => {
        options.push(value)
        return {
          sendMail: async (message) => {
            mail.push(message)
          },
        }
      },
    })

    try {
      const provider = emailProvider()
      expect(provider.id).toBe("smtp")
      await provider.send({
        to: "guest@example.com",
        subject: "Hello",
        text: "Body",
        html: "<p>Body</p>",
      })

      expect(options[0]).toMatchObject({
        host: "smtp.test",
        port: 2525,
        secure: true,
        auth: { user: "smtp-user", pass: "smtp-pass" },
        from: "orders@example.com",
      })
      expect(mail[0]).toMatchObject({
        from: "orders@example.com",
        to: "guest@example.com",
        subject: "Hello",
      })
    } finally {
      restoreEnv(saved)
    }
  })

  test("selects the HTTP SMS provider only when a URL is configured", () => {
    const saved = captureEnv()
    process.env.SMS_PROVIDER = "http"
    process.env.SMS_HTTP_URL = "https://sms.test/send"
    process.env.SMS_HTTP_API_KEY = "key"
    process.env.SMS_HTTP_FROM = "RESTAURANT"
    resetEnvCache()

    try {
      expect(smsProvider().id).toBe("http")

      delete process.env.SMS_HTTP_URL
      resetEnvCache()
      expect(smsProvider().id).toBe("console")
    } finally {
      restoreEnv(saved)
    }
  })
})

describe("console providers", () => {
  test("logs masked recipients and never the full contact", async () => {
    const entries: Array<Record<string, unknown>> = []
    const log: MessagingLog = (entry) => entries.push(entry)

    await new ConsoleEmailProvider(log).send({
      to: "alice@example.com",
      subject: "Order received",
      text: "Hi",
      html: "<p>Hi</p>",
    })
    await new ConsoleSmsProvider(log).send({
      to: "+8801700000089",
      text: "Your order is ready",
    })

    const serialized = JSON.stringify(entries)
    expect(serialized).toContain("a***@e.com")
    expect(serialized).toContain("+8801***89")
    expect(serialized).not.toContain("alice@example.com")
    expect(serialized).not.toContain("+8801700000089")
  })
})

describe("SmtpEmailProvider", () => {
  test("sends through the injectable transport", async () => {
    const sent: SmtpMail[] = []
    const transport: SmtpTransport = {
      sendMail: async (message) => {
        sent.push(message)
      },
    }

    const provider = new SmtpEmailProvider(
      {
        host: "smtp.test",
        port: 1025,
        secure: false,
        from: "noreply@example.com",
      },
      () => transport,
    )

    await provider.send({
      to: "guest@example.com",
      subject: "Receipt",
      text: "Paid",
      html: "<p>Paid</p>",
    })

    expect(sent).toEqual([
      {
        from: "noreply@example.com",
        to: "guest@example.com",
        subject: "Receipt",
        text: "Paid",
        html: "<p>Paid</p>",
      },
    ])
  })
})

describe("HttpSmsProvider", () => {
  test("posts JSON with a bearer token", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    const fakeFetch: typeof fetch = async (input, init) => {
      calls.push({ url: String(input), init })
      return new Response("ok", { status: 200 })
    }

    const provider = new HttpSmsProvider(
      { url: "https://sms.test/send", apiKey: "secret-key", from: "RESTO" },
      fakeFetch,
    )
    await provider.send({ to: "+8801700000089", text: "Ready" })

    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe("https://sms.test/send")
    expect(calls[0]!.init?.method).toBe("POST")
    const headers = new Headers(calls[0]!.init?.headers)
    expect(headers.get("authorization")).toBe("Bearer secret-key")
    expect(headers.get("content-type")).toBe("application/json")
    expect(JSON.parse(String(calls[0]!.init?.body))).toEqual({
      to: "+8801700000089",
      from: "RESTO",
      text: "Ready",
    })
  })

  test("throws on a non-2xx gateway response so the job retries", async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response("nope", { status: 502 })
    const provider = new HttpSmsProvider(
      { url: "https://sms.test/send", apiKey: "key", from: "RESTO" },
      fakeFetch,
    )

    await expect(
      provider.send({ to: "+8801700000089", text: "Ready" }),
    ).rejects.toThrow("502")
  })
})
