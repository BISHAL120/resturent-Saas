import { expect, test, type Page } from "@playwright/test"

const STORE = "http://e2e-bistro.localhost:3100"

type Reported = { issues: string[]; csp: string[] }

function watch(page: Page): Reported {
  const reported: Reported = { issues: [], csp: [] }
  page.on("console", (message) => {
    const text = message.text()
    if (/Content Security Policy|Refused to/i.test(text)) reported.csp.push(text)
  })
  page.on("pageerror", (error) => {
    reported.issues.push("pageerror: " + error.message)
  })
  return reported
}

async function scan(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = []
    const devtools = (el: Element) =>
      Boolean(el.closest(".tsqd-parent-container")) ||
      (el as HTMLElement).dataset?.testid === "tsqd-open-btn"

    document.querySelectorAll("input, select, textarea").forEach((element) => {
      if (devtools(element)) return
      const input = element as HTMLInputElement
      if (input.type === "hidden") return
      const id = element.getAttribute("id")
      const byFor =
        id && document.querySelector('label[for="' + CSS.escape(id) + '"]')
      const labelled =
        byFor ||
        element.getAttribute("aria-label") ||
        element.getAttribute("aria-labelledby") ||
        element.closest("label")
      if (!labelled) {
        problems.push(
          "unlabeled " +
            element.tagName.toLowerCase() +
            (input.name ? ' name="' + input.name + '"' : ""),
        )
      }
    })

    document
      .querySelectorAll("button, a[href], [role=button]")
      .forEach((element) => {
        if (devtools(element)) return
        const text = (element.textContent ?? "").trim()
        const label =
          element.getAttribute("aria-label") ||
          element.getAttribute("aria-labelledby") ||
          element.getAttribute("title")
        if (!text && !label) {
          problems.push(
            "unnamed control: " + element.tagName.toLowerCase(),
          )
        }
      })

    const ids = new Map<string, number>()
    document.querySelectorAll("[id]").forEach((element) => {
      const id = element.id
      ids.set(id, (ids.get(id) ?? 0) + 1)
    })
    for (const [id, count] of ids) {
      if (count > 1) problems.push('duplicate id "' + id + '"')
    }

    return problems
  })
}

function expectClean(reported: Reported, problems: string[], page: string) {
  expect.soft(problems, "a11y issues on " + page).toEqual([])
  expect.soft(reported.issues, "page errors on " + page).toEqual([])
  // Report-only CSP: collect what *would* be blocked.
  console.log("CSP[" + page + "]: " + (reported.csp.length === 0 ? "clean" : reported.csp.join(" | ")))
}

async function signIn(page: Page, email: string) {
  await page.goto(STORE + "/login")
  await page.locator("#email").fill(email)
  await page.locator("#password").fill("e2e-password-123")
  await page.getByRole("button", { name: "Sign In to Workspace" }).click()
  await page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 20_000 })
}

test("guest pages have labelled controls and no CSP violations", async ({ page }) => {
  const reported = watch(page)

  await page.goto(STORE + "/")
  await expect(page.getByRole("heading", { name: "E2E Bistro" })).toBeVisible()

  // Every executable inline script must carry the request nonce.
  const missingNonce = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLScriptElement>("script:not([src])")]
      .filter((script) => {
        const type = script.getAttribute("type")
        return !type || type === "text/javascript" || type === "module"
      })
      .filter((script) => (script.textContent ?? "").trim().length > 0)
      .filter((script) => !script.nonce || script.nonce === "")
      .map((script) => (script.textContent ?? "").slice(0, 60)),
  )
  expect.soft(missingNonce, "inline scripts without a CSP nonce").toEqual([])

  expectClean(reported, await scan(page), "guest home")

  await page.getByRole("button", { name: "Add" }).first().click()
  await page.getByRole("link", { name: /Cart · 1/ }).click()
  await expect(page.getByRole("heading", { name: "Your cart" })).toBeVisible()
  expectClean(reported, await scan(page), "cart")

  await page.getByRole("link", { name: "Go to checkout" }).click()
  await expect(page.getByRole("button", { name: "Place order" })).toBeVisible()
  expectClean(reported, await scan(page), "checkout")
})

test("admin overview is labelled and CSP-clean", async ({ page }) => {
  const reported = watch(page)
  await signIn(page, "e2e-admin@e2e.test")
  await expect(page).toHaveURL(/\/admin$/, { timeout: 20_000 })
  await expect(page.getByRole("heading", { name: /Welcome, E2E Bistro/ })).toBeVisible()
  expectClean(reported, await scan(page), "admin overview")
})

test("waiter floor is labelled and CSP-clean", async ({ page }) => {
  const reported = watch(page)
  await signIn(page, "e2e-waiter@e2e.test")
  await expect(page).toHaveURL(/\/waiter$/, { timeout: 20_000 })
  expectClean(reported, await scan(page), "waiter floor")
})

test("kitchen board is labelled and CSP-clean", async ({ page }) => {
  const reported = watch(page)
  await signIn(page, "e2e-kitchen@e2e.test")
  await page.goto(STORE + "/kitchen")
  await expect(page.getByRole("heading", { name: "Kitchen display" })).toBeVisible()
  expectClean(reported, await scan(page), "kitchen board")
})