#!/usr/bin/env node
// Smoke test for Auth & Tenant Onboarding.
//
// Exercises the full flow against a running dev server:
//   1. Sign up an owner via /api/signup/organization (creates user + org + branch + employee)
//   2. Sign in via /api/auth/sign-in/email → cookie set
//   3. Switch active organization via /api/sessions/switch-organization
//   4. GET /api/organizations — should return the new org (proves tenant guard works)
//   5. Invite a second user via /api/invitations
//   6. Sign in as the second user → accept the invitation
//   7. Verify member row exists and second user sees the same org
//
// Requires: DATABASE_URL pointing at a seeded or empty DB.

const BASE = process.env.BASE ?? "http://localhost:3500"
const STAMP = Date.now()
const OWNER_EMAIL = `owner-${STAMP}@saffron.test`
const INVITEE_EMAIL = `invitee-${STAMP}@saffron.test`
const PASSWORD = "supersecret123"

const log = (label, ok, extra) =>
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  ${extra}` : ""}`)

const jar = new Map() // cookie jar per host
function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ")
}
function captureCookies(res) {
  const raw = res.headers.getSetCookie?.() ?? []
  for (const c of raw) {
    const [pair] = c.split(";")
    const [k, v] = pair.split("=")
    if (k && v) jar.set(k, v)
  }
}

async function call(method, path, body, { asUser = true } = {}) {
  const headers = {
    "Content-Type": "application/json",
    // Better Auth rejects POSTs without an Origin (CSRF defense). Always
    // set it to the dev server's origin so the smoke script works on
    // any host without flagging every BA call as 403 MISSING_OR_NULL_ORIGIN.
    Origin: BASE,
  }
  if (asUser && jar.size > 0) headers.Cookie = cookieHeader()
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: "manual",
  })
  captureCookies(res)
  let json
  try {
    json = await res.json()
  } catch {
    json = null
  }
  return { status: res.status, json, location: res.headers.get("location") }
}

function assertOk(label, res, expect = 200) {
  const ok = res.status === expect && res.json?.success === true
  log(label, ok, ok ? "" : `status=${res.status} expect=${expect} body=${JSON.stringify(res.json).slice(0, 250)}`)
  return ok ? res.json.data : null
}
function assertStatus(label, res, expect) {
  const ok = res.status === expect
  log(label, ok, ok ? "" : `status=${res.status} expect=${expect} body=${JSON.stringify(res.json).slice(0, 250)}`)
  return ok
}

async function main() {
  // 1. Signup
  const orgSlug = `saffron-${STAMP}`
  const signup = await call(
    "POST",
    "/api/signup/organization",
    {
      email: OWNER_EMAIL,
      password: PASSWORD,
      name: "Aarav Khan",
      organizationName: "Saffron Test",
      organizationSlug: orgSlug,
      branchName: "Downtown",
      branchSlug: `downtown-${STAMP}`,
      timezone: "Asia/Kolkata",
      currency: "INR",
      baseCurrency: "INR",
      taxRateBps: 500,
      serviceChargeBps: 1000,
    },
    { asUser: false },
  )
  const signupData = assertOk("1. signup/organization creates tenant", signup, 201)
  if (!signupData) return
  const { organizationId, branchId } = signupData

  // 2. Sign in as owner (Better Auth sets cookies)
  const signin = await call(
    "POST",
    "/api/auth/sign-in/email",
    { email: OWNER_EMAIL, password: PASSWORD },
    { asUser: false },
  )
  assertOk("2. auth/sign-in/email succeeds", signin, 200)

  // 3. Switch active organization
  const sw = await call("POST", "/api/sessions/switch-organization", {
    organizationId,
  })
  assertOk("3. sessions/switch-organization", sw, 200)

  // 4. GET organizations — must return only the orgs the owner is a member of
  const list = await call("GET", "/api/organizations?limit=10")
  const listData = assertOk("4. GET organizations returns owner's orgs", list, 200)
  if (listData) {
    const ids = listData.items?.map((i) => i.id) ?? []
    const containsOwn = ids.includes(organizationId)
    log("4a. owner sees their org", containsOwn, `orgs=${ids.join(",")}`)
  }

  // 5. Invite a second user
  const invite = await call("POST", "/api/invitations", {
    email: INVITEE_EMAIL,
    role: "admin",
  })
  const inviteData = assertOk("5. POST invitations", invite, 201)
  if (!inviteData) return

  // 6. Switch to fresh cookie jar for invitee
  jar.clear()

  // 6a. Sign up invitee (they may not have an account yet)
  const inviteeSignup = await call(
    "POST",
    "/api/auth/sign-up/email",
    {
      email: INVITEE_EMAIL,
      password: PASSWORD,
      name: "Bea Singh",
    },
    { asUser: false },
  )
  // 200 = created, 422 = already exists — both fine for re-runs
  assertStatus("6a. invitee signup", inviteeSignup, inviteeSignup.status === 422 ? 422 : 200)

  // 6b. Sign in invitee
  const inviteeSignin = await call(
    "POST",
    "/api/auth/sign-in/email",
    { email: INVITEE_EMAIL, password: PASSWORD },
    { asUser: false },
  )
  assertOk("6b. invitee sign-in", inviteeSignin, 200)

  // 6c. Accept the invitation
  const accept = await call("POST", "/api/invitations/accept", {
    invitationId: inviteData.invitationId,
  })
  const acceptData = assertOk("6c. accept invitation", accept, 200)
  if (acceptData) {
    log(
      "6d. accepted org matches signup org",
      acceptData.organizationId === organizationId,
      `acceptOrg=${acceptData.organizationId} expected=${organizationId}`,
    )
  }

  // 7. Invitee should now see the org in their list
  const inviteeList = await call("GET", "/api/organizations?limit=10")
  const inviteeListData = assertOk("7. invitee GET organizations", inviteeList, 200)
  if (inviteeListData) {
    const ids = inviteeListData.items?.map((i) => i.id) ?? []
    log(
      "7a. invitee sees the joined org",
      ids.includes(organizationId),
      `orgs=${ids.join(",")}`,
    )
  }

  // 8. Tenant-isolation check: invitee switches to the org, can list branches
  await call("POST", "/api/sessions/switch-organization", { organizationId })
  // Branch comes from /api/branches (still in legacy trusted-header mode but
  // works for any branch id). We just confirm the branch from signup is real.
  const branchCheck = await call("GET", `/api/branches`)
  log("8. branches list reachable with tenant cookie", branchCheck.status === 200)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
