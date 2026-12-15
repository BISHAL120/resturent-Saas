/**
 * Manual/offline fallback descriptor.
 *
 * Used by demo seeds and operator-activated subscriptions. There is no online
 * checkout: calling `createCheckout` fails clearly so the billing service can
 * return a 503 configuration error instead of inventing a payment.
 */
import {
  ProviderUnavailableError,
  WebhookVerificationError,
  type CheckoutResult,
  type NormalizedWebhook,
  type PaymentCurrency,
  type PaymentProvider,
  type PaymentsConfig,
} from "../types"

export const manualProvider: PaymentProvider = {
  id: "manual",

  isConfigured(_config: PaymentsConfig): boolean {
    return true
  },

  supportsCurrency(_currency: PaymentCurrency): boolean {
    return true
  },

  async createCheckout(): Promise<CheckoutResult> {
    throw new ProviderUnavailableError(
      "This plan is not available for online checkout.",
    )
  },

  async verifyWebhook(): Promise<NormalizedWebhook> {
    throw new WebhookVerificationError("Manual subscriptions have no webhooks.")
  },
}
