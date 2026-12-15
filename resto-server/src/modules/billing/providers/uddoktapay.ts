/**
 * UddoktaPay (Bangladesh, BDT) one-time checkouts.
 *
 * UddoktaPay has no webhook signature. A webhook or redirect is therefore only
 * a trigger: the billing service records it and then calls the Verify Payment
 * API with the invoice id. Renewal is a new checkout; UddoktaPay does not have
 * a recurring subscription object for this integration.
 */
import { majorToMinor, minorToMajorString } from "../amounts"
import { parseBodyObject, readJson, sha256Hex, timeoutSignal } from "../http"
import {
  firstString,
  intervalFromMetadata,
  invoiceIdFromMetadata,
  isRecord,
  metadataOf,
  organizationIdFromMetadata,
  planKeyFromMetadata,
  type CheckoutInput,
  type CheckoutResult,
  type NormalizedWebhook,
  type PaymentCurrency,
  type PaymentProvider,
  type PaymentsConfig,
  type ProviderInvoice,
  type ProviderStatus,
} from "../types"

function trimBase(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "")
}

async function postJson(
  url: string,
  apiKey: string,
  body: unknown,
  config: PaymentsConfig,
): Promise<Response> {
  return config.fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      "RT-UDDOKTAPAY-API-KEY": apiKey,
    },
    body: JSON.stringify(body),
    signal: timeoutSignal(),
  })
}

function statusWord(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : ""
}

function outcomeOf(...candidates: unknown[]): ProviderStatus["outcome"] {
  for (const candidate of candidates) {
    const word = statusWord(candidate)
    if (["completed", "paid", "success", "successful"].includes(word)) return "paid"
    if (["failed", "declined", "error", "rejected"].includes(word)) return "failed"
    if (["cancelled", "canceled"].includes(word)) return "cancelled"
  }
  return "ignored"
}

export const uddoktapayProvider: PaymentProvider = {
  id: "uddoktapay",

  isConfigured(config: PaymentsConfig): boolean {
    return (
      config.uddoktapay.baseUrl.trim() !== "" &&
      config.uddoktapay.apiKey.trim() !== ""
    )
  },

  supportsCurrency(currency: PaymentCurrency): boolean {
    return currency === "BDT"
  },

  async createCheckout(
    input: CheckoutInput,
    config: PaymentsConfig,
  ): Promise<CheckoutResult> {
    const base = trimBase(config.uddoktapay.baseUrl)
    const url = base + config.uddoktapay.checkoutPath
    const response = await postJson(
      url,
      config.uddoktapay.apiKey,
      {
        full_name: input.customerName?.trim() || "Restaurant Owner",
        email:
          input.customerEmail?.trim() ||
          `billing+${input.invoiceId.toLowerCase()}@resto.local`,
        phone: input.customerPhone?.trim() || "",
        amount: minorToMajorString(input.amountMinor),
        currency: "BDT",
        metadata: {
          organization_id: input.organizationId,
          invoice_id: input.invoiceId,
          plan_key: input.planKey,
          interval: input.interval,
        },
        redirect_url: input.returnUrl,
        cancel_url: input.cancelUrl,
        webhook_url: input.webhookUrl,
        return_type: "GET",
      },
      config,
    )

    if (!response.ok) {
      throw new Error("UddoktaPay checkout request failed.")
    }

    const payload = await readJson(response)
    const record = isRecord(payload) ? payload : {}
    const data = isRecord(record.data) ? record.data : {}
    const checkoutUrl = firstString(
      record.payment_url,
      record.checkout_url,
      data.payment_url,
      data.checkout_url,
    )
    if (!checkoutUrl) {
      throw new Error("UddoktaPay did not return a payment URL.")
    }
    return { checkoutUrl }
  },

  async verifyWebhook(
    _headers,
    rawBody: Buffer,
    _config: PaymentsConfig,
  ): Promise<NormalizedWebhook> {
    const payload = parseBodyObject(rawBody)
    const metadata = metadataOf(payload.metadata)
    // UddoktaPay's own invoice/payment ids live at the top level. The metadata
    // invoice_id is *our* SubscriptionInvoice id, used to locate the row.
    const providerInvoiceId = firstString(payload.invoice_id)
    const paymentId = firstString(
      payload.payment_id,
      metadata.payment_id,
      metadata.paymentId,
    )
    const ourInvoiceId =
      invoiceIdFromMetadata(metadata) ??
      firstString(payload.invoice_id, metadata.invoice_id, metadata.invoiceId)
    const eventId =
      paymentId ??
      providerInvoiceId ??
      firstString(payload.event_id, payload.eventId) ??
      "uddokta:" + sha256Hex(rawBody)

    return {
      eventId,
      eventType: "payment.callback",
      providerRef: providerInvoiceId ?? paymentId ?? null,
      providerSubscriptionRef: null,
      customData: {
        organizationId:
          organizationIdFromMetadata(metadata) ??
          firstString(payload.organization_id),
        invoiceId: ourInvoiceId,
        planKey:
          planKeyFromMetadata(metadata) ?? firstString(payload.plan_key),
        interval:
          intervalFromMetadata(metadata) ?? firstString(payload.interval),
      },
      amountMinor: majorToMinor(payload.amount ?? payload.paid_amount),
      currency: "BDT",
      // Never authoritative: the service calls fetchStatus before paying.
      outcome: "ignored",
      payload,
    }
  },

  async fetchStatus(
    invoice: ProviderInvoice,
    config: PaymentsConfig,
  ): Promise<ProviderStatus | null> {
    if (
      !config.uddoktapay.baseUrl.trim() ||
      !config.uddoktapay.apiKey.trim() ||
      !config.uddoktapay.verifyPath.trim() ||
      !invoice.providerRef
    ) {
      return null
    }

    let response: Response
    try {
      response = await postJson(
        trimBase(config.uddoktapay.baseUrl) + config.uddoktapay.verifyPath,
        config.uddoktapay.apiKey,
        { invoice_id: invoice.providerRef },
        config,
      )
    } catch {
      return null
    }
    if (!response.ok) return null

    const payload = await readJson(response)
    if (!isRecord(payload)) return null

    const data = isRecord(payload.data) ? payload.data : payload
    const metadata = metadataOf(data.metadata ?? payload.metadata)
    const outcome = outcomeOf(
      data.payment_status,
      data.status,
      payload.payment_status,
      typeof payload.status === "string" ? payload.status : undefined,
    )

    return {
      outcome,
      providerRef:
        firstString(data.invoice_id, data.payment_id, payload.invoice_id) ??
        invoice.providerRef,
      amountMinor: majorToMinor(
        data.amount ?? data.paid_amount ?? payload.amount ?? payload.paid_amount,
      ),
      currency: "BDT",
      metadata,
      payload,
    }
  },
}
