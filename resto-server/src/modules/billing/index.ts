export { contracts } from "./contracts"
export { billingPlatformRouter, billingRouter } from "./routes"
export {
  cancelSubscription,
  getBillingOverview,
  listPlans,
  startCheckout,
  type BillingOverview,
  type CheckoutRequest,
  type CheckoutView,
  type InvoiceView,
  type PlanView,
  type SubscriptionView,
} from "./service"
export {
  evaluateSubscriptionAccess,
  getSubscriptionAccess,
  isWriteBlocked,
  type SubscriptionAccess,
  type SubscriptionAccessInfo,
} from "./access"
export {
  billingPlans,
  getPlan,
  graceDaysFor,
  normalizePlanKey,
  priceFor,
  resetBillingPlansCache,
  resetBillingPlansForTests,
  setBillingPlansForTests,
  trialDaysFor,
  type Plan,
  type PlanPrice,
} from "./plans"
export {
  billingConfig,
  providerById,
  providerForCurrency,
  resetBillingConfigForTests,
  setBillingConfigForTests,
  type PaymentsConfigOverrides,
} from "./registry"
export {
  handlePaddleWebhook,
  handleUddoktaReturn,
  handleUddoktaWebhook,
  type UddoktaReturnResult,
  type WebhookAck,
} from "./webhooks"
export { majorToMinor, minorFromInteger, minorToMajorString } from "./amounts"
export { addDays, addInterval, addMonths } from "./periods"
export {
  parsePaddleEvent,
  parsePaddleSignature,
  verifyPaddleSignature,
} from "./providers/paddle"
export { uddoktapayProvider } from "./providers/uddoktapay"
export type {
  CheckoutInput,
  CheckoutResult,
  NormalizedWebhook,
  PaymentCurrency,
  PaymentProvider,
  PaymentProviderId,
  PaymentsConfig,
  ProviderInvoice,
  ProviderStatus,
  WebhookOutcome,
} from "./types"
