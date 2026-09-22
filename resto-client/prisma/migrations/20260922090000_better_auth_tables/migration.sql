-- Add columns missing from the foundation migration that Better Auth requires:
--   - Organization.logo   (Better Auth's organization schema references `logo`,
--                          not `logoUrl`)
--   - Invitation.createdAt (Better Auth's invitation schema requires createdAt)
--
-- The foundation migration (20260921154903_foundation) created the tables with
-- PascalCase names ("Organization", "Invitation") so we keep the same casing
-- here.

ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "logo" TEXT;

ALTER TABLE "Invitation" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
