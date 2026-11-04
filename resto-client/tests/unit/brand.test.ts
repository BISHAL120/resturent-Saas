import assert from "node:assert/strict"
import { test } from "node:test"

import { brandStyle } from "../../lib/brand"

test("brandStyle validates hex and picks a readable foreground", () => {
  assert.deepEqual(brandStyle("#fc8019"), {
    "--primary": "#fc8019",
    "--primary-foreground": "#0b0b0b",
  })
  assert.deepEqual(brandStyle("#1f2937"), {
    "--primary": "#1f2937",
    "--primary-foreground": "#ffffff",
  })
})

test("brandStyle rejects missing or unsafe values", () => {
  assert.equal(brandStyle(null), undefined)
  assert.equal(brandStyle(""), undefined)
  assert.equal(brandStyle("red"), undefined)
  assert.equal(brandStyle("#fff"), undefined)
  assert.equal(brandStyle("#12345g"), undefined)
})
