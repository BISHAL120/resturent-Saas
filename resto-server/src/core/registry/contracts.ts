import { contracts as catalogContracts } from "@/modules/catalog/catalog.contracts"
import { contracts as crmContracts } from "@/modules/crm/crm.contracts"
import { contracts as floorContracts } from "@/modules/floor/floor.contracts"
import { contracts as reservationContracts } from "@/modules/reservations/reservations.contracts"
import { contracts as identityContracts } from "@/modules/identity/identity.contracts"
import { contracts as inventoryContracts } from "@/modules/inventory/inventory.contracts"
import { contracts as offersContracts } from "@/modules/offers/offers.contracts"
import { contracts as ordersContracts } from "@/modules/orders/orders.contracts"
import { contracts as paymentsContracts } from "@/modules/payments/payments.contracts"
import { contracts as onlinePaymentsContracts } from "@/modules/payments-online/contracts"
import { contracts as realtimeContracts } from "@/modules/realtime/contracts"
import { contracts as qrTokenContracts } from "@/modules/qr-tokens/contracts"
import { contracts as reportingContracts } from "@/modules/reporting/reporting.contracts"
import { contracts as serviceContracts } from "@/modules/service/service.contracts"
import { contracts as storefrontContracts } from "@/modules/storefront/storefront.contracts"
import { contracts as loyaltyContracts } from "@/modules/loyalty/loyalty.contracts"
import { contracts as reviewContracts } from "@/modules/reviews/reviews.contracts"
import { contracts as workforceContracts } from "@/modules/workforce/workforce.contracts"
import { contracts as notificationContracts } from "@/modules/notifications/notifications.contracts"
import { contracts as exportContracts } from "@/modules/exports/exports.contracts"
import { contracts as shiftContracts } from "@/modules/shifts/shifts.contracts"
import { staffSignupContract } from "@/modules/auth/staff-signup.contracts"
import type { Contract } from "@/core/http/contract"

export const allContracts: readonly Contract[] = [
  ...identityContracts,
  ...catalogContracts,
  ...floorContracts,
  ...reservationContracts,
  ...ordersContracts,
  ...serviceContracts,
  ...inventoryContracts,
  ...offersContracts,
  ...crmContracts,
  ...workforceContracts,
  ...reportingContracts,
  ...paymentsContracts,
  ...onlinePaymentsContracts,
  ...realtimeContracts,
  ...qrTokenContracts,
  ...storefrontContracts,
  ...loyaltyContracts,
  ...reviewContracts,
  ...notificationContracts,
  ...exportContracts,
  ...shiftContracts,
  staffSignupContract,
] as unknown as Contract[]

export function contractKey(contract: Pick<Contract, "method" | "path">): string {
  return `${contract.method} ${contract.path}`
}

export const contractKeys = new Set(allContracts.map(contractKey))
