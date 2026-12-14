-- Employee shift scheduling.

CREATE TYPE "ShiftStatus" AS ENUM ('scheduled', 'completed', 'cancelled');

CREATE TABLE "Shift" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "roleTitle" TEXT,
    "station" TEXT,
    "zone" TEXT,
    "notes" TEXT,
    "status" "ShiftStatus" NOT NULL DEFAULT 'scheduled',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shift_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Shift_organizationId_startsAt_idx"
  ON "Shift"("organizationId", "startsAt");

CREATE INDEX "Shift_organizationId_employeeId_startsAt_idx"
  ON "Shift"("organizationId", "employeeId", "startsAt");

ALTER TABLE "Shift" ADD CONSTRAINT "Shift_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Shift" ADD CONSTRAINT "Shift_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
