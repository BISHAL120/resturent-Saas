-- Printed table QR tokens.
--
-- A token is an HMAC-signed payload over (organizationId, branchId, tableId,
-- version). Rotating bumps qrTokenVersion so every previously printed code
-- stops resolving. qrRevokedAt disables the current token without changing
-- its version, so it can be re-enabled by rotating.

ALTER TABLE "Table"
  ADD COLUMN "qrTokenVersion" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "qrRevokedAt" TIMESTAMP(3);
