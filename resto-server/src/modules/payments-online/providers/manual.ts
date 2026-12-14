/**
 * Manual/cash fallback descriptor.
 *
 * There is no online checkout for manual payments: staff record them through
 * the existing ledger endpoints. This provider is always "configured" so the
 * storefront can describe the fallback without pretending a checkout exists.
 */
import {
  WebhookVerificationError,
  type CheckoutInput,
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

  async createCheckout(
    _input: CheckoutInput,
    _config: PaymentsConfig,
  ): Promise<CheckoutResult> {
    throw new Error(
      "Manual payments are recorded by staff; there is no online checkout.",
    )
  },

  async verifyWebhook(): Promise<NormalizedWebhook> {
    throw new WebhookVerificationError("Manual payments have no webhooks.")
  },
}
