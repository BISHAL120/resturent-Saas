import dotenv from "dotenv"
import { afterAll, beforeAll } from "vitest"

dotenv.config({ path: ".env.test", override: true })

const { prisma } = await import("@/lib/prisma")

beforeAll(async () => {
  await prisma.$connect()
})

afterAll(async () => {
  await prisma.$disconnect()
})
