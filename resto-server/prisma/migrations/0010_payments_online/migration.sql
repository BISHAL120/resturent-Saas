-- Online payment attempts, provider webhook events, and the online ledger method.

CREATE TYPE "PaymentAttemptStatus" AS ENUM ('pending', 'paid', 'failed', 'cancelled', 'refunded', 'pending_review');

ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'online';

CREATE TABLE "PaymentAttempt" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerRef" TEXT,
    "status" "PaymentAttemptStatus" NOT NULL DEFAULT 'pending',
    "amountMinor" INTEGER NOT NULL,
    "currency" "CurrencyType" NOT NULL,
    "checkoutUrl" TEXT,
    "customerEmail" TEXT,
    "customerName" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "expiresAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentAttempt_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PaymentEvent" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "attemptId" TEXT,
    "payload" JSONB NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "result" TEXT NOT NULL,

    CONSTRAINT "PaymentEvent_pkey" PRIMARY KEY ("id")
);

-- Postgres treats NULLs as distinct in a unique index, so pending attempts
-- without a provider reference may coexist until the provider assigns one.
CREATE UNIQUE INDEX "PaymentAttempt_provider_providerRef_key"
  ON "PaymentAttempt"("provider", "providerRef");

CREATE INDEX "PaymentAttempt_organizationId_orderId_idx"
  ON "PaymentAttempt"("organizationId", "orderId");

CREATE INDEX "PaymentAttempt_organizationId_status_idx"
  ON "PaymentAttempt"("organizationId", "status");

CREATE UNIQUE INDEX "PaymentEvent_provider_eventId_key"
  ON "PaymentEvent"("provider", "eventId");

CREATE INDEX "PaymentEvent_attemptId_idx" ON "PaymentEvent"("attemptId");

ALTER TABLE "PaymentAttempt" ADD CONSTRAINT "PaymentAttempt_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PaymentAttempt" ADD CONSTRAINT "PaymentAttempt_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PaymentEvent" ADD CONSTRAINT "PaymentEvent_attemptId_fkey"
  FOREIGN KEY ("attemptId") REFERENCES "PaymentAttempt"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
