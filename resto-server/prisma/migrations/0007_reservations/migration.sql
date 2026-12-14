-- Table reservations: guest booking requests and staff seating.

CREATE TYPE "ReservationStatus" AS ENUM (
  'pending',
  'confirmed',
  'seated',
  'completed',
  'cancelled',
  'no_show'
);

CREATE TABLE "Reservation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "tableId" TEXT,
    "tableSessionId" TEXT,
    "visitorId" TEXT,
    "guestName" TEXT NOT NULL,
    "guestPhone" TEXT NOT NULL,
    "guestEmail" TEXT,
    "partySize" INTEGER NOT NULL,
    "reservationAt" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 90,
    "status" "ReservationStatus" NOT NULL DEFAULT 'pending',
    "note" TEXT,
    "source" TEXT NOT NULL DEFAULT 'web',
    "createdById" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "seatedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Reservation_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Reservation_organizationId_reservationAt_status_idx"
  ON "Reservation"("organizationId", "reservationAt", "status");

CREATE INDEX "Reservation_organizationId_tableId_reservationAt_idx"
  ON "Reservation"("organizationId", "tableId", "reservationAt");

CREATE INDEX "Reservation_organizationId_visitorId_idx"
  ON "Reservation"("organizationId", "visitorId");

ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "Branch"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_tableId_fkey"
  FOREIGN KEY ("tableId") REFERENCES "Table"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_tableSessionId_fkey"
  FOREIGN KEY ("tableSessionId") REFERENCES "TableSession"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
