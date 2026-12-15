/**
 * Provider registry: environment configuration, currency routing and the
 * test-only overrides used by the HTTP/unit suites.
 */
import { env } from "@/config/env"

import { manualProvider } from "./providers/manual"
import { paddleProvider } from "./providers/paddle"
import { uddoktapayProvider } from "./providers/uddoktapay"
import type {
  PaymentCurrency,
  PaymentProvider,
  PaymentProviderId,
  PaymentsConfig,
} from "./types"

const SANDBOX_API = "https://sandbox-api.paddle.com"
const LIVE_API = "https://api.paddle.com"

export const providers: readonly PaymentProvider[] = [
  uddoktapayProvider,
  paddleProvider,
  manualProvider,
]

export type PaymentsConfigOverrides = {
  publicBaseUrl?: string
  returnUrl?: string
  fetch?: typeof fetch
  uddoktapay?: Partial<PaymentsConfig["uddoktapay"]>
  paddle?: Partial<PaymentsConfig["paddle"]>
}

let overrides: PaymentsConfigOverrides | null = null

function baseConfig(): PaymentsConfig {
  const e = env()
  return {
    publicBaseUrl: e.PAYMENTS_PUBLIC_BASE_URL.trim(),
    returnUrl: e.BILLING_CLIENT_RETURN_URL.trim(),
    fetch: globalThis.fetch,
    uddoktapay: {
      baseUrl: e.UDDOKTAPAY_BASE_URL,
      apiKey: e.UDDOKTAPAY_API_KEY,
      checkoutPath: e.UDDOKTAPAY_CHECKOUT_PATH,
      verifyPath: e.UDDOKTAPAY_VERIFY_PATH,
    },
    paddle: {
      apiKey: e.PADDLE_API_KEY,
      webhookSecret: e.PADDLE_WEBHOOK_SECRET,
      environment: e.PADDLE_ENVIRONMENT,
      apiBase: e.PADDLE_ENVIRONMENT === "live" ? LIVE_API : SANDBOX_API,
      taxCategory: e.PADDLE_TAX_CATEGORY,
      toleranceSeconds: e.PADDLE_WEBHOOK_TOLERANCE_SECONDS,
    },
  }
}

export function billingConfig(): PaymentsConfig {
  const base = baseConfig()
  if (!overrides) return base
  return {
    publicBaseUrl: overrides.publicBaseUrl ?? base.publicBaseUrl,
    returnUrl: overrides.returnUrl ?? base.returnUrl,
    fetch: overrides.fetch ?? base.fetch,
    uddoktapay: { ...base.uddoktapay, ...overrides.uddoktapay },
    paddle: { ...base.paddle, ...overrides.paddle },
  }
}

/** Replace provider configuration for a test run (never used in production). */
export function setBillingConfigForTests(
  value: PaymentsConfigOverrides,
): void {
  overrides = value
}

export function resetBillingConfigForTests(): void {
  overrides = null
}

export function providerById(id: PaymentProviderId): PaymentProvider {
  const provider = providers.find((entry) => entry.id === id)
  if (!provider) throw new Error("Unknown billing provider: " + id)
  return provider
}

/**
 * BDT routes to UddoktaPay; every other supported currency routes to Paddle.
 * A provider with missing credentials is treated as unavailable.
 */
export function providerForCurrency(
  currency: PaymentCurrency,
  config: PaymentsConfig = billingConfig(),
): PaymentProvider | null {
  const candidate =
    currency === "BDT" ? providerById("uddoktapay") : providerById("paddle")
  if (!candidate.supportsCurrency(currency)) return null
  return candidate.isConfigured(config) ? candidate : null
}
