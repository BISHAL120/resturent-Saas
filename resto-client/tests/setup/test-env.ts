/**
 * Loaded with --import before test modules so Prisma and Better Auth see the
 * test database and a deterministic secret.
 */
import "dotenv/config"

const testUrl = process.env.DATABASE_URL_TEST
if (testUrl) {
  process.env.DATABASE_URL = testUrl
}
