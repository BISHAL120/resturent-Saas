import dotenv from "dotenv"
import { afterAll, beforeAll } from "vitest"

dotenv.config({ path: ".env.test", override: true })

/**
 * `.env.test` must win over `.env`. Without this guard a missing test file
 * would silently fall through to the development DATABASE_URL and the suite
 * would truncate the dev database.
 */
function assertTestDatabase(): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error(
      "Tests must run with NODE_ENV=test. Copy .env.test.example to .env.test.",
    )
  }
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL is missing. Copy .env.test.example to .env.test and point it at the test database.",
    )
  }
  const database = new URL(databaseUrl).pathname.replace(/^\//, "")
  if (!database.endsWith("_test")) {
    throw new Error(
      `Refusing to run tests against "${database}": DATABASE_URL must point at a *_test database.`,
    )
  }
}

assertTestDatabase()

const { prisma } = await import("@/lib/prisma")

beforeAll(async () => {
  await prisma.$connect()
})

afterAll(async () => {
  await prisma.$disconnect()
})
