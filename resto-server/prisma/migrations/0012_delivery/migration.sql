-- Delivery fulfilment: per-branch configuration and per-order snapshots.
--
-- Money stays in integer minor units. The delivery fee is added after tax and
-- service charge (it is not taxed or service-charged), matching the existing
-- pricing pipeline.

CREATE TYPE "DeliveryStatus" AS ENUM (
  'pending',
  'assigned',
  'out_for_delivery',
  'delivered',
  'failed'
);

ALTER TABLE "Branch"
  ADD COLUMN "deliveryEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "deliveryFeeMinor" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "deliveryFreeAboveMinor" INTEGER,
  ADD COLUMN "deliveryMinOrderMinor" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "deliveryEtaMinutes" INTEGER;

ALTER TABLE "Order"
  ADD COLUMN "deliveryAddress" JSONB,
  ADD COLUMN "deliveryInstructions" TEXT,
  ADD COLUMN "deliveryFeeMinor" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "deliveryStatus" "DeliveryStatus",
  ADD COLUMN "deliveryAssigneeName" TEXT,
  ADD COLUMN "deliveryAssignedAt" TIMESTAMP(3),
  ADD COLUMN "deliveryOutForDeliveryAt" TIMESTAMP(3),
  ADD COLUMN "deliveryDeliveredAt" TIMESTAMP(3);

CREATE INDEX "Order_organizationId_deliveryStatus_idx"
  ON "Order"("organizationId", "deliveryStatus");
