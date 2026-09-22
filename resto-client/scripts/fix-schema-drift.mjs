import { PrismaClient } from "@prisma/client"

const p = new PrismaClient()

console.log("Adding missing columns to bring DB in sync with Prisma schema...")

// Organization.logo
try {
  await p.$executeRawUnsafe(`ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "logo" TEXT`)
  console.log("  + Organization.logo")
} catch (e) {
  console.log("  - Organization.logo:", e.message)
}

// Invitation.createdAt (required by Better Auth)
try {
  await p.$executeRawUnsafe(`ALTER TABLE "Invitation" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP`)
  console.log("  + Invitation.createdAt")
} catch (e) {
  console.log("  - Invitation.createdAt:", e.message)
}

console.log("Done.")
await p.$disconnect()
