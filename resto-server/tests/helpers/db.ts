import { prisma } from "@/lib/prisma"

/**
 * Tables in truncation order. CASCADE handles foreign keys; TRUNCATE keeps the
 * suite fast between tests.
 */
const TABLES = [
  "IdempotencyKey",
  "DomainEvent",
  "Notification",
  "AuditLog",
  "Review",
  "LoyaltyEntry",
  "Customer",
  "StockMovement",
  "RecipeLine",
  "Ingredient",
  "Shift",
  "Employee",
  "ServiceRequest",
  "SubscriptionEvent",
  "SubscriptionInvoice",
  "Payment",
  "OfferRedemption",
  "OrderItem",
  "Order",
  "Reservation",
  "TableSession",
  "Table",
  "Offer",
  "MenuItem",
  "MenuCategory",
  "Branch",
  "Subscription",
  "Invitation",
  "Member",
  "Session",
  "Account",
  "Organization",
  "User",
]

export async function resetDatabase(): Promise<void> {
  const list = TABLES.map((table) => '"' + table + '"').join(", ")
  await prisma.$executeRawUnsafe('TRUNCATE TABLE ' + list + " CASCADE")
}

export { prisma }
