import { maskPhone } from "../masking"
import type {
  MessagingLog,
  SmsMessage,
  SmsProvider,
} from "../types"

/** Development fallback: logs a masked recipient and the message length. */
export class ConsoleSmsProvider implements SmsProvider {
  readonly id = "console"

  constructor(private readonly log: MessagingLog) {}

  async send(message: SmsMessage): Promise<void> {
    this.log(
      {
        provider: this.id,
        to: maskPhone(message.to),
        length: message.text.length,
      },
      "outbound sms (console provider)",
    )
  }
}

export type HttpSmsOptions = {
  url: string
  apiKey: string
  from: string
}

/**
 * Generic JSON-over-HTTP gateway. Any provider that accepts
 * `POST {to, from, text}` with a bearer token can be plugged in via env.
 */
export class HttpSmsProvider implements SmsProvider {
  readonly id = "http"

  constructor(
    private readonly options: HttpSmsOptions,
    private readonly fetchImpl: typeof fetch,
  ) {}

  async send(message: SmsMessage): Promise<void> {
    const response = await this.fetchImpl(this.options.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + this.options.apiKey,
      },
      body: JSON.stringify({
        to: message.to,
        from: this.options.from,
        text: message.text,
      }),
    })
    if (!response.ok) {
      throw new Error("SMS gateway responded with " + response.status)
    }
  }
}
