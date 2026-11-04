import { config } from "dotenv"

export default async function globalSetup() {
  config({ path: ".env.test" })
  const { seedE2E } = await import("./seed")
  await seedE2E()
}
