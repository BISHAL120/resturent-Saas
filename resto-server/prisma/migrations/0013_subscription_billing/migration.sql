-- SaaS subscription billing replaces guest-order online checkout.
--
-- The legacy Subscription row is preserved and reshaped in place: the
-- organization link, trial/period timestamps and plan are carried over, the
-- Stripe-only columns are dropped and the status enum is remapped to the new
-- trial|active|past_due|cancelled|expired lifecycle.
--
-- Guest checkout tables are no longer used: PaymentAttempt/PaymentEvent are
-- dropped. The new provider idempotency table is SubscriptionEvent.

-- New enums ----------------------------------------------------------------

CREATE TYPE "BillingInterval" AS ENUM ('monthly', 'yearly');

CREATE TYPE "SubscriptionInvoiceStatus" AS ENUM ('pending', 'paid', 'failed', 'refunded');

-- Reshape Subscription -----------------------------------------------------

ALTER TABLE "Subscription" RENAME COLUMN "referenceId" TO "organizationId";
ALTER TABLE "Subscription" RENAME COLUMN "plan" TO "planKey";
ALTER TABLE "Subscription" RENAME COLUMN "periodStart" TO "currentPeriodStart";
ALTER TABLE "Subscription" RENAME COLUMN "periodEnd" TO "currentPeriodEnd";
ALTER TABLE "Subscription" RENAME COLUMN "trialEnd" TO "trialEndsAt";

ALTER TABLE "Subscription"
  ALTER COLUMN "planKey" TYPE TEXT
  USING (
    CASE "planKey"::text
      WHEN 'Starter' THEN 'starter'
      WHEN 'Growth' THEN 'growth'
      WHEN 'Pro' THEN 'pro'
      ELSE lower("planKey"::text)
    END
  );

ALTER TABLE "Subscription"
  ADD COLUMN "interval" "BillingInterval" NOT NULL DEFAULT 'monthly',
  ADD COLUMN "provider" TEXT,
  ADD COLUMN "providerSubscriptionRef" TEXT,
  ADD COLUMN "currency" "CurrencyType" NOT NULL DEFAULT 'USD',
  ADD COLUMN "graceEndsAt" TIMESTAMP(3),
  ADD COLUMN "cancelledAt" TIMESTAMP(3);

UPDATE "Subscription" AS s
   SET "currency" = o."defaultCurrency"
  FROM "Organization" AS o
 WHERE o."id" = s."organizationId";

ALTER TYPE "SubscriptionStatus" RENAME TO "SubscriptionStatus_old";
CREATE TYPE "SubscriptionStatus" AS ENUM ('trial', 'active', 'past_due', 'cancelled', 'expired');

ALTER TABLE "Subscription" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Subscription"
  ALTER COLUMN "status" TYPE "SubscriptionStatus"
  USING (
    CASE "status"::text
      WHEN 'trialing' THEN 'trial'
      WHEN 'active' THEN 'active'
      WHEN 'past_due' THEN 'past_due'
      WHEN 'canceled' THEN 'cancelled'
      WHEN 'incomplete' THEN 'expired'
      WHEN 'unpaid' THEN 'expired'
      ELSE 'expired'
    END
  )::"SubscriptionStatus";
ALTER TABLE "Subscription" ALTER COLUMN "status" SET DEFAULT 'trial';

DROP TYPE "SubscriptionStatus_old";

ALTER TABLE "Subscription"
  DROP COLUMN "cancelAtPeriodEnd",
  DROP COLUMN "seats",
  DROP COLUMN "stripeCustomerId",
  DROP COLUMN "stripeSubscriptionId",
  DROP COLUMN "trialStart";

DROP INDEX IF EXISTS "Subscription_referenceId_idx";
ALTER TABLE "Subscription" DROP CONSTRAINT "Subscription_referenceId_fkey";
ALTER TABLE "Subscription"
  ADD CONSTRAINT "Subscription_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- Guest checkout tables are gone ------------------------------------------

DROP TABLE "PaymentEvent";
DROP TABLE "PaymentAttempt";
DROP TYPE "PaymentAttemptStatus";
DROP TYPE "Packages";

-- Subscription invoices and provider event log -----------------------------

CREATE TABLE "SubscriptionInvoice" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "subscriptionId" TEXT,
    "planKey" TEXT NOT NULL,
    "interval" "BillingInterval" NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" "CurrencyType" NOT NULL,
    "provider" TEXT,
    "providerRef" TEXT,
    "checkoutUrl" TEXT,
    "status" "SubscriptionInvoiceStatus" NOT NULL DEFAULT 'pending',
    "periodStart" TIMESTAMP(3),
    "periodEnd" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubscriptionInvoice_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SubscriptionEvent" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "organizationId" TEXT,
    "subscriptionId" TEXT,
    "invoiceId" TEXT,
    "payload" JSONB NOT NULL,
    "result" TEXT NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubscriptionEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SubscriptionInvoice_organizationId_createdAt_idx" ON "SubscriptionInvoice"("organizationId", "createdAt");
CREATE INDEX "SubscriptionInvoice_organizationId_status_idx" ON "SubscriptionInvoice"("organizationId", "status");
CREATE UNIQUE INDEX "SubscriptionInvoice_provider_providerRef_key" ON "SubscriptionInvoice"("provider", "providerRef");

CREATE INDEX "SubscriptionEvent_organizationId_idx" ON "SubscriptionEvent"("organizationId");
CREATE INDEX "SubscriptionEvent_invoiceId_idx" ON "SubscriptionEvent"("invoiceId");
CREATE UNIQUE INDEX "SubscriptionEvent_provider_eventId_key" ON "SubscriptionEvent"("provider", "eventId");

CREATE INDEX "Subscription_organizationId_idx" ON "Subscription"("organizationId");
CREATE INDEX "Subscription_status_currentPeriodEnd_idx" ON "Subscription"("status", "currentPeriodEnd");
CREATE UNIQUE INDEX "Subscription_provider_providerSubscriptionRef_key" ON "Subscription"("provider", "providerSubscriptionRef");

ALTER TABLE "SubscriptionInvoice"
  ADD CONSTRAINT "SubscriptionInvoice_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SubscriptionInvoice"
  ADD CONSTRAINT "SubscriptionInvoice_subscriptionId_fkey"
  FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
