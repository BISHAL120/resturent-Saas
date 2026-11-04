import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import vm from "node:vm"
import { createRequire } from "node:module"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import ts from "typescript"

const require = createRequire(import.meta.url)
const testDir = path.dirname(fileURLToPath(import.meta.url))

function load(file) {
  const full = path.resolve(testDir, "..", file)
  const code = ts.transpileModule(fs.readFileSync(full, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText

  const mod = { exports: {} }
  vm.runInThisContext("(function(require,module,exports){" + code + "\n})", {
    filename: full,
  })(require, mod, mod.exports)
  return mod.exports
}

const { workspaceSchema } = load("lib/workspaces/schema.ts")
const domain = load("lib/tenant/domain.ts")

const valid = {
  name: "  Acme Bistro  ",
  slug: "  ACME-BISTRO  ",
  plan: "Growth",
  email: " Owner@Acme.Test ",
  password: "password123",
  userName: " Bishal  ",
}

test("workspace schema trims and normalizes valid input", () => {
  const result = workspaceSchema.safeParse(valid)
  assert.equal(result.success, true)
  assert.deepEqual(result.data, {
    name: "Acme Bistro",
    slug: "acme-bistro",
    plan: "Growth",
    email: "owner@acme.test",
    password: "password123",
    userName: "Bishal",
  })
})

test("workspace schema rejects whitespace names and incomplete credentials", () => {
  assert.equal(
    workspaceSchema.safeParse({ ...valid, name: "   " }).success,
    false,
  )
  assert.equal(
    workspaceSchema.safeParse({ ...valid, password: undefined }).success,
    false,
  )
  assert.equal(
    workspaceSchema.safeParse({ ...valid, email: undefined }).success,
    false,
  )
  assert.equal(
    workspaceSchema.safeParse({ ...valid, password: "short" }).success,
    false,
  )
})

test("workspace schema rejects unknown fields", () => {
  assert.equal(
    workspaceSchema.safeParse({ ...valid, role: "Admin" }).success,
    false,
  )
})

test("apex origin check rejects tenant, malformed and missing origins", () => {
  const previousNodeEnv = process.env.NODE_ENV
  process.env.NODE_ENV = "test"
  try {
    assert.equal(domain.isApexOrigin("http://localhost:3000"), true)
    assert.equal(domain.isApexOrigin("http://localhost:4000"), true)
    assert.equal(domain.isApexOrigin("https://evil.example"), false)
    assert.equal(domain.isApexOrigin("not-a-url"), false)
    assert.equal(domain.isApexOrigin(null), false)
    assert.equal(domain.isApexOrigin("https://acme.localhost:3000"), false)
  } finally {
    process.env.NODE_ENV = previousNodeEnv
  }
})

test("slug validation rejects reserved and malformed values", () => {
  assert.equal(domain.validateSlug("acme-bistro").ok, true)
  assert.equal(domain.validateSlug("ab").ok, false)
  assert.equal(domain.validateSlug("-acme").ok, false)
  assert.equal(domain.validateSlug("admin").ok, false)
  assert.equal(domain.validateSlug("acme_bistro").ok, false)
})
