import { config } from "dotenv"
import { defineConfig, devices } from "@playwright/test"

config({ path: ".env.test" })

const PORT = 3100
const BASE = "http://localhost:" + PORT
process.env.NEXT_PUBLIC_ROOT_DOMAIN = "localhost:" + PORT

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: BASE,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: "pnpm dev --port " + PORT,
    url: BASE,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      ...process.env,
      NEXT_PUBLIC_ROOT_DOMAIN: "localhost:" + PORT,
    },
  },
})