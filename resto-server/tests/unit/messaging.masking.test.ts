import { describe, expect, test } from "vitest"

import { maskEmail, maskPhone } from "@/modules/messaging/masking"

describe("messaging masking", () => {
  test("masks the local part and most of the domain", () => {
    expect(maskEmail("alice@example.com")).toBe("a***@e.com")
    expect(maskEmail("a@x.com")).toBe("a***@x.com")
  })

  test("never returns the full address for malformed input", () => {
    expect(maskEmail("not-an-email")).toBe("***")
    expect(maskEmail("")).toBe("***")
    expect(maskEmail("@example.com")).toBe("***")
  })

  test("keeps only a short prefix and suffix of a phone number", () => {
    expect(maskPhone("+8801700000089")).toBe("+8801***89")
    expect(maskPhone("+8801700000000")).toBe("+8801***00")
  })

  test("masks short phone numbers entirely", () => {
    expect(maskPhone("123456")).toBe("***")
    expect(maskPhone("+123")).toBe("***")
  })
})
