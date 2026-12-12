import { contracts as catalogContracts } from "@/modules/catalog/catalog.contracts"
import { contracts as crmContracts } from "@/modules/crm/crm.contracts"
import { contracts as floorContracts } from "@/modules/floor/floor.contracts"
import { contracts as identityContracts } from "@/modules/identity/identity.contracts"
import { contracts as inventoryContracts } from "@/modules/inventory/inventory.contracts"
import { contracts as offersContracts } from "@/modules/offers/offers.contracts"
import { contracts as ordersContracts } from "@/modules/orders/orders.contracts"
import { contracts as paymentsContracts } from "@/modules/payments/payments.contracts"
import { contracts as reportingContracts } from "@/modules/reporting/reporting.contracts"
import { contracts as serviceContracts } from "@/modules/service/service.contracts"
import { contracts as storefrontContracts } from "@/modules/storefront/storefront.contracts"
import { contracts as workforceContracts } from "@/modules/workforce/workforce.contracts"
import { staffSignupContract } from "@/modules/auth/staff-signup.contracts"
import type { Contract } from "@/core/http/contract"

export const allContracts: readonly Contract[] = [
  ...identityContracts,
  ...catalogContracts,
  ...floorContracts,
  ...ordersContracts,
  ...serviceContracts,
  ...inventoryContracts,
  ...offersContracts,
  ...crmContracts,
  ...workforceContracts,
  ...reportingContracts,
  ...paymentsContracts,
  ...storefrontContracts,
  staffSignupContract,
] as unknown as Contract[]

export function contractKey(contract: Pick<Contract, "method" | "path">): string {
  return `${contract.method} ${contract.path}`
}

export const contractKeys = new Set(allContracts.map(contractKey))
