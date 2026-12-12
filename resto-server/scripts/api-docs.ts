/**
 * Generates docs/api/<group>.md and openapi.json from the route contracts.
 * Run with: pnpm docs:api
 */
import fs from "node:fs"
import path from "node:path"

import { z } from "zod"

import { allContracts } from "@/core/registry/contracts"
import { statusFor } from "@/lib/platform/errors"
import type { Contract } from "@/core/http/contract"

const root = process.cwd()
const contracts = [...allContracts].sort(
  (a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method),
)

function groupOf(routePath: string): string {
  const segment = routePath.split("/")[3]
  return ["admin", "manager", "waiter", "kitchen", "storefront"].includes(segment)
    ? segment
    : "platform"
}

function authLabel(auth: Contract["auth"]): string {
  if (auth.kind === "public") return "Public"
  if (auth.kind === "guest") return "Guest (tenant host, no session)"
  if (auth.kind === "session") return "Authenticated session"
  return auth.roles.join(" or ")
}

function jsonSchemaOf(schema: unknown): any {
  try {
    return z.toJSONSchema(schema as z.ZodType, { io: "input" })
  } catch {
    return null
  }
}

function typeOf(property: any): string {
  if (property.enum) return "enum(" + property.enum.join(", ") + ")"
  if (property.anyOf) return property.anyOf.map(typeOf).join(" / ")
  if (property.type === "array") return "array<" + typeOf(property.items ?? {}) + ">"
  return property.type ?? "unknown"
}

function detailsOf(property: any): string {
  const parts: string[] = []
  if (property.minLength !== undefined) parts.push("min " + property.minLength)
  if (property.maxLength !== undefined) parts.push("max " + property.maxLength)
  if (property.minimum !== undefined) parts.push("min " + property.minimum)
  if (property.maximum !== undefined) parts.push("max " + property.maximum)
  if (property.minItems !== undefined) parts.push("min items " + property.minItems)
  if (property.maxItems !== undefined) parts.push("max items " + property.maxItems)
  if (property.default !== undefined) parts.push("default " + JSON.stringify(property.default))
  return parts.join(", ")
}

function schemaTable(schema: unknown, label: string): string {
  const json = jsonSchemaOf(schema)
  if (!json) return "_Schema unavailable._"
  const properties = json.properties ?? {}
  const required = new Set(json.required ?? [])
  const rows = ["| field | type | required | constraints |", "|---|---|---|---|"]
  for (const [name, property] of Object.entries(properties)) {
    rows.push(
      "| " + name + " | " + typeOf(property) + " | " +
        (required.has(name) ? "yes" : "no") + " | " + detailsOf(property) + " |",
    )
  }
  if (rows.length === 2) return "_No " + label + " fields._"
  return rows.join("\n")
}

function endpointBlock(contract: Contract): string {
  const lines: string[] = []
  lines.push("### " + contract.method + " " + contract.path, "")
  lines.push(contract.summary, "")
  lines.push("| Property | Value |", "|---|---|")
  lines.push("| Auth | " + authLabel(contract.auth) + " |")
  lines.push("| Success status | " + (contract.successStatus ?? 200) + " |")
  lines.push(
    "| Rate limit | " +
      (contract.rateLimit
        ? contract.rateLimit.limit + " per " + contract.rateLimit.windowMs + " ms"
        : "default") +
      " |",
    "",
  )

  if (contract.doc?.headers) {
    lines.push("**Headers**", "", "| header | requirement |", "|---|---|")
    for (const [header, requirement] of Object.entries(contract.doc.headers)) {
      lines.push("| " + header + " | " + requirement + " |")
    }
    lines.push("")
  }
  if (contract.params) {
    lines.push("**Path parameters**", "", schemaTable(contract.params, "path"), "")
  }
  if (contract.query) {
    lines.push("**Query parameters**", "", schemaTable(contract.query, "query"), "")
  }
  if (contract.body) {
    lines.push("**Request body** (application/json)", "", schemaTable(contract.body, "body"), "")
  }
  if (contract.doc?.body) {
    lines.push("**Example request**", "", "    " + JSON.stringify(contract.doc.body), "")
  }

  lines.push("**Success response**", "")
  lines.push("    " + JSON.stringify(contract.doc?.success ?? { success: true, data: {} }), "")
  lines.push("**Errors**", "", "| status | code | when |", "|---|---|---|")
  const errorCodes = [...(contract.errors ?? [])]
  for (const code of errorCodes) {
    lines.push("| " + statusFor(code) + " | " + code + " | see [error catalogue](../errors.md) |")
  }
  lines.push("")
  return lines.join("\n")
}

const groups = new Map<string, Contract[]>()
for (const contract of contracts) {
  const group = groupOf(contract.path)
  const list = groups.get(group) ?? []
  list.push(contract)
  groups.set(group, list)
}

const outDir = path.join(root, "docs/api")
fs.mkdirSync(outDir, { recursive: true })
const outputs = new Map<string, string>()

for (const [group, list] of groups) {
  const header =
    "# " + group[0]!.toUpperCase() + group.slice(1) + " API\n\n" +
    "Generated from route contracts. Do not edit by hand - run `pnpm docs:api`.\n\n" +
    "All responses use the envelope documented in [README.md](README.md).\n\n"
  outputs.set(
    path.join(outDir, group + ".md"),
    header + list.map(endpointBlock).join("\n---\n\n"),
  )
}

const openapi: any = {
  openapi: "3.1.0",
  info: { title: "RestoOS Express API", version: "0.1.0" },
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
  const operation: any = {
    summary: contract.summary,
    security:
      contract.auth.kind === "roles" || contract.auth.kind === "session"
        ? [{ sessionCookie: [] }]
        : [],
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

outputs.set(path.join(root, "openapi.json"), JSON.stringify(openapi, null, 2) + "\n")

const checking = process.argv.includes("--check")
const stale: string[] = []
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
  console.log("Generated " + contracts.length + " endpoints across " + groups.size + " groups.")
}
