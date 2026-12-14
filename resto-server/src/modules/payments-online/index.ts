export { contracts } from "./contracts"
export { onlinePaymentsRouter, paymentsPlatformRouter } from "./routes"
export {
  getOnlinePayment,
  getPaymentOptions,
  handlePaddleWebhook,
  handleUddoktaReturn,
  handleUddoktaWebhook,
  startOnlinePayment,
  type OnlinePaymentView,
  type UddoktaReturnResult,
  type WebhookAck,
} from "./service"
export {
  describePaymentOptions,
  paymentsConfig,
  providerById,
  providerForCurrency,
  resetPaymentsConfigForTests,
  setPaymentsConfigForTests,
  type PaymentOptions,
  type PaymentsConfigOverrides,
} from "./registry"
export { majorToMinor, minorFromInteger, minorToMajorString } from "./amounts"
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
  ProviderAttempt,
  ProviderStatus,
  WebhookOutcome,
} from "./types"
