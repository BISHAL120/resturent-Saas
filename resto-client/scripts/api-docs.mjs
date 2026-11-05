/**
 * Generates docs/api/<group>.md and openapi.json from the route contracts.
 *
 * Contracts are the single source of truth: method, path, auth, body/params
 * schemas and declared error codes. Run with: pnpm docs:api
 */
import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"

import { z } from "zod"

const root = process.cwd()
const errorsModule = await import(
  pathToFileURL(path.join(root, "lib/platform/errors.ts")).href
)
const statusFor = errorsModule.statusFor

const contracts = []
const modulesDir = path.join(root, "modules")

for (const entry of fs.readdirSync(modulesDir, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue
  const dir = path.join(modulesDir, entry.name)
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith(".contracts.ts")) continue
    const mod = await import(pathToFileURL(path.join(dir, file)).href)
    if (Array.isArray(mod.contracts)) contracts.push(...mod.contracts)
  }
}

contracts.sort(
  (a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method),
)

function groupOf(routePath) {
  const segment = routePath.split("/")[3]
  return ["admin", "manager", "waiter", "kitchen", "storefront"].includes(
    segment,
  )
    ? segment
    : "platform"
}

function authLabel(auth) {
  if (auth.kind === "public") return "Public"
  if (auth.kind === "guest") return "Guest (tenant host, no session)"
  return auth.roles.join(" or ")
}

function jsonSchemaOf(schema) {
  try {
    return z.toJSONSchema(schema, { io: "input" })
  } catch {
    return null
  }
}

function typeOf(property) {
  if (property.enum) return "enum(" + property.enum.join(", ") + ")"
  if (property.anyOf) return property.anyOf.map(typeOf).join(" / ")
  if (property.type === "array") {
    return "array<" + typeOf(property.items ?? {}) + ">"
  }
  return property.type ?? "unknown"
}

function detailsOf(property) {
  const parts = []
  if (property.minLength !== undefined) parts.push("min " + property.minLength)
  if (property.maxLength !== undefined) parts.push("max " + property.maxLength)
  if (property.minimum !== undefined) parts.push("min " + property.minimum)
  if (property.maximum !== undefined) parts.push("max " + property.maximum)
  if (property.minItems !== undefined) parts.push("min items " + property.minItems)
  if (property.maxItems !== undefined) parts.push("max items " + property.maxItems)
  if (property.default !== undefined) {
    parts.push("default " + JSON.stringify(property.default))
  }
  return parts.join(", ")
}

function schemaTable(schema, label) {
  const json = jsonSchemaOf(schema)
  if (!json) return "_Schema unavailable._"
  const properties = json.properties ?? {}
  const required = new Set(json.required ?? [])
  const rows = [
    "| field | type | required | constraints |",
    "|---|---|---|---|",
  ]
  for (const [name, property] of Object.entries(properties)) {
    rows.push(
      "| " + name + " | " + typeOf(property) + " | " +
        (required.has(name) ? "yes" : "no") + " | " + detailsOf(property) + " |",
    )
  }
  if (rows.length === 2) return "_No " + label + " fields._"
  return rows.join("\n")
}

function endpointBlock(contract) {
  const lines = []
  lines.push("### " + contract.method + " " + contract.path)
  lines.push("")
  lines.push(contract.summary)
  lines.push("")
  lines.push("| Property | Value |")
  lines.push("|---|---|")
  lines.push("| Auth | " + authLabel(contract.auth) + " |")
  lines.push("| Success status | " + (contract.successStatus ?? 200) + " |")
  lines.push(
    "| Rate limit | " +
      (contract.rateLimit
        ? contract.rateLimit.limit + " per " + contract.rateLimit.windowMs + " ms"
        : "default") +
      " |",
  )
  lines.push("")

  if (contract.doc?.headers) {
    lines.push("**Headers**")
    lines.push("")
    lines.push("| header | requirement |")
    lines.push("|---|---|")
    for (const [header, requirement] of Object.entries(contract.doc.headers)) {
      lines.push("| " + header + " | " + requirement + " |")
    }
    lines.push("")
  }

  if (contract.params) {
    lines.push("**Path parameters**")
    lines.push("")
    lines.push(schemaTable(contract.params, "path"))
    lines.push("")
  }
  if (contract.query) {
    lines.push("**Query parameters**")
    lines.push("")
    lines.push(schemaTable(contract.query, "query"))
    lines.push("")
  }
  if (contract.body) {
    lines.push("**Request body** (application/json)")
    lines.push("")
    lines.push(schemaTable(contract.body, "body"))
    lines.push("")
  }

  if (contract.doc?.body) {
    lines.push("**Example request**")
    lines.push("")
    lines.push("    " + JSON.stringify(contract.doc.body))
    lines.push("")
  }

  lines.push("**Success response**")
  lines.push("")
  lines.push("    " + JSON.stringify(contract.doc?.success ?? { success: true, data: {} }))
  lines.push("")
  lines.push("**Errors**")
  lines.push("")
  lines.push("| status | code | when |")
  lines.push("|---|---|---|")
  const errorCodes = [...(contract.errors ?? [])]
  if (
    contract.auth.kind === "roles" &&
    !errorCodes.includes("TENANT_MISMATCH")
  ) {
    errorCodes.push("TENANT_MISMATCH")
  }
  for (const code of errorCodes) {
    lines.push(
      "| " + statusFor(code) + " | " + code +
        " | see [error catalogue](../errors.md) |",
    )
  }
  lines.push("")
  return lines.join("\n")
}

const groups = new Map()
for (const contract of contracts) {
  const group = groupOf(contract.path)
  if (!groups.has(group)) groups.set(group, [])
  groups.get(group).push(contract)
}

const outDir = path.join(root, "docs/api")
fs.mkdirSync(outDir, { recursive: true })

const outputs = new Map()

for (const [group, list] of groups) {
  const header =
    "# " + group[0].toUpperCase() + group.slice(1) + " API\n\n" +
    "Generated from route contracts. Do not edit by hand - run pnpm docs:api.\n\n" +
    "All responses use the envelope documented in [README.md](README.md).\n\n"
  outputs.set(
    path.join(outDir, group + ".md"),
    header + list.map(endpointBlock).join("\n---\n\n"),
  )
}

const openapi = {
  openapi: "3.1.0",
  info: { title: "Restaurant Platform API", version: "0.1.0" },
  components: {
    securitySchemes: {
      sessionCookie: { type: "apiKey", in: "cookie", name: "rmp.session_token" },
    },
  },
  paths: {},
}

for (const contract of contracts) {
  const method = contract.method.toLowerCase()
  const pathKey = contract.path.replace(/\[([^\]]+)\]/g, "{$1}")
  openapi.paths[pathKey] ??= {}
  const operation = {
    summary: contract.summary,
    security: contract.auth.kind === "roles" ? [{ sessionCookie: [] }] : [],
    responses: {
      [contract.successStatus ?? 200]: {
        description: "Success",
        content: { "application/json": { schema: { type: "object" } } },
      },
    },
  }
  if (contract.body) {
    operation.requestBody = {
      content: { "application/json": { schema: jsonSchemaOf(contract.body) } },
    }
  }
  openapi.paths[pathKey][method] = operation
}

outputs.set(
  path.join(root, "openapi.json"),
  JSON.stringify(openapi, null, 2) + "\n",
)

const checking = process.argv.includes("--check")
const stale = []

for (const [file, content] of outputs) {
  const current = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null
  if (checking) {
    if (current !== content) stale.push(path.relative(root, file))
  } else {
    fs.writeFileSync(file, content)
  }
}

if (checking) {
  if (stale.length > 0) {
    console.error("Stale API docs: " + stale.join(", "))
    console.error("Run: pnpm docs:api")
    process.exit(1)
  }
  console.log("API docs are up to date (" + contracts.length + " endpoints).")
} else {
  console.log(
    "Generated " + contracts.length + " endpoints across " + groups.size + " groups.",
  )
}