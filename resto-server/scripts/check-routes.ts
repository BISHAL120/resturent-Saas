process.env.NODE_ENV = "test"
process.env.DATABASE_URL ??= "postgresql://check:check@localhost:5432/check"
process.env.BETTER_AUTH_SECRET = "check-secret-that-is-at-least-thirty-two-characters"
process.env.ROOT_DOMAIN ??= "localhost:4000"
process.env.COOKIE_SECURE = "false"

const { allContracts, contractKey } = await import("@/core/registry/contracts")
const { registeredRouteKeys } = await import("@/core/http/define-route")
await import("@/app")

const declared = new Set(allContracts.map(contractKey))
const missing = [...declared].filter((key) => !registeredRouteKeys.has(key))
const extra = [...registeredRouteKeys].filter((key) => !declared.has(key))

if (missing.length || extra.length) {
  if (missing.length) console.error("Missing routes:\n" + missing.join("\n"))
  if (extra.length) console.error("Routes without contracts:\n" + extra.join("\n"))
  process.exitCode = 1
} else {
  console.log(`All ${declared.size} contract routes are registered.`)
}

export {}
