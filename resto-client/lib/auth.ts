/**
 * Better Auth instance — single source of truth for identity & multi-tenant
 * membership in this app.
 *
 * Layers (kept separate so each can evolve):
 *  - Better Auth owns:  User, Session, Account, Verification,
 *                       Organization, Member, Invitation
 *  - App owns:          Organization (id matched), Branch, Employee,
 *                       Customer, Order, ...
 *
 * Every Better Auth `organization` row has a matching app `Organization` row
 * with the same `id` — created together during signup.
 *
 * Docs: https://better-auth.com/docs/integrations/next
 */
import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { APIError } from "better-auth/api"
import { nextCookies } from "better-auth/next-js"
import { oneTimeToken, organization } from "better-auth/plugins"

import { ORGANIZATION_LIMIT } from "@/lib/plans"
import { prisma } from "@/lib/prisma"
import { ROOT_DOMAIN } from "@/lib/tenant/domain"

const secret = process.env.BETTER_AUTH_SECRET
if (!secret || secret.length < 32) {
  // Better Auth falls back to a publicly-known default secret when none is
  // provided — that allows forged session cookies, so fail closed instead.
  throw new Error(
    "BETTER_AUTH_SECRET must be set to a random string of at least 32 characters",
  )
}

if (process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_ROOT_DOMAIN) {
  // Every tenant URL and trusted origin derives from this value; without it
  // production would silently treat tenant hosts as the apex domain.
  throw new Error("NEXT_PUBLIC_ROOT_DOMAIN is required in production")
}

export const auth = betterAuth({
  secret,

  // Prisma adapter — uses our singleton `prisma` to share the connection pool.
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),

  // Email + password for staff and tenant owners.
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    // No email provider yet — swap in Resend/Postmark to deliver `url`.
    // The reset URL embeds a one-time token, so it must never be logged.
    sendResetPassword: async ({ user }) => {
      // eslint-disable-next-line no-console
      console.info("[auth] Password reset requested", { email: user.email })
    },
    revokeSessionsOnPasswordReset: true,
  },

  // Multi-tenant membership — the workhorse of the SaaS layer.
  // See https://better-auth.com/docs/plugins/organization
  plugins: [
    organization({
      // Orgs are created exclusively through `POST /api/workspaces`, which
      // enforces slug rules, creates the trial subscription and assigns the
      // Admin role. Enabling Better Auth's own create endpoint would let any
      // signed-in user bypass all of that (reserved slugs, unbilled tenants).
      allowUserToCreateOrganization: false,

      // Membership defaults.
      organizationLimit: ORGANIZATION_LIMIT,
      membershipLimit: 200,
      creatorRole: "owner",

      // Invitations expire after 7 days instead of default 48h
      // (better UX for restaurant teams).
      invitationExpiresIn: 60 * 60 * 24 * 7,

      // Billing and closure are app concerns: the app soft-deletes
      // organizations and requires an audited billing flow first.
      disableOrganizationDeletion: true,

      // No email provider wired yet — log to console so devs see the link.
      // Swap with `sendInvitationEmail` calling Resend/Postmark/etc.
      sendInvitationEmail: async (data) => {
        // eslint-disable-next-line no-console
        console.info(
          "[auth] Invitation issued",
          {
            invitationId: data.id,
            email: data.email,
            organizationId: data.organization.id,
            role: data.role,
            acceptUrl: `/invitations/accept?id=${data.id}`,
          },
        )
      },
      schema: {
        organization: {
          additionalFields: {
            ownerId: {
              type: "string",
              required: true,
              input: false, // clients can't set it
            },
          },
        },
        member: {
          additionalFields: {
            // App roles live on `Member.roles` (see lib/rbac.ts). Declaring the
            // field keeps Better Auth from stripping it, while `input: false`
            // stops clients from setting roles through auth endpoints.
            roles: {
              type: "string[]",
              required: false,
              input: false,
            },
          },
        },
      },
      organizationHooks: {
        beforeCreateOrganization: async ({ organization, user }) => {
          return {
            data: {
              ...organization,
              ownerId: user.id,
            },
          }
        },

        // The slug is the tenant routing key. It is immutable after creation;
        // renames go through the audited app settings endpoint instead.
        beforeUpdateOrganization: async ({ organization, member }) => {
          const current = await prisma.organization.findUnique({
            where: { id: member.organizationId },
            select: { slug: true },
          })
          if (!current) return
          return { data: { ...organization, slug: current.slug } }
        },

        // Better Auth's member endpoints are still mounted. Keep the same
        // last-admin invariant the app service enforces.
        beforeRemoveMember: async ({ member }) => {
          if (!member.roles?.includes("Admin")) return
          const remaining = await prisma.member.count({
            where: {
              organizationId: member.organizationId,
              id: { not: member.id },
              roles: { has: "Admin" },
              isActive: true,
            },
          })
          if (remaining === 0) {
            throw new APIError("CONFLICT", {
              message: "Cannot remove the last Admin of this workspace.",
            })
          }
        },

        // Members created through Better Auth (invite acceptance, direct
        // add) must be active, or the role layouts lock them out even after
        // an Admin assigns app roles. App roles themselves are assigned in
        // roles admin (see modules/identity and PATCH /api/v1/admin/members).
        afterAddMember: async ({ member }) => {
          await prisma.member.update({
            where: { id: member.id },
            data: { isActive: true },
          })
        },
        afterAcceptInvitation: async ({ member }) => {
          await prisma.member.update({
            where: { id: member.id },
            data: { isActive: true },
          })
        },
      }
    }),

    // Session cookies are host-only (one per tenant subdomain). After
    // sign-in on the apex domain we mint a short-lived, single-use token
    // and verify it on the tenant host, which sets the session cookie
    // there. Tokens are stored hashed and expire after 3 minutes.
    oneTimeToken({ expiresIn: 3, storeToken: "hashed" }),

    // MUST be last per Better Auth docs — handles cookie writes for RSCs
    // and server actions so `getSession()` reflects fresh state.
    nextCookies(),
  ],

  // Session lifetime & rotation. The cookie cache is disabled: tenant
  // binding must be read from the database on every request so a stale
  // cached session can never point at another workspace.
  session: {
    expiresIn: 60 * 60 * 24 * 7,     // 7 days
    updateAge: 60 * 60 * 24,          // refresh once per day
    cookieCache: {
      enabled: false,
    },
  },

  advanced: {
    cookiePrefix: "rmp",              // Restaurant Management Platform
  },

  // Trusted origins for CSRF + same-site cookie scoping. Tenant apps live
  // on `{slug}.ROOT_DOMAIN`, so every subdomain of the apex is trusted.
  trustedOrigins: [
    process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
    `http://${ROOT_DOMAIN}`,
    `https://${ROOT_DOMAIN}`,
    `http://*.${ROOT_DOMAIN}`,
    `https://*.${ROOT_DOMAIN}`,
    // Dev servers change ports easily (3000 busy, 3001, a preview build…).
    // Widen only local loopback, and only outside production.
    ...(process.env.NODE_ENV === "production"
      ? []
      : ["http://localhost:*", "http://127.0.0.1:*", "http://*.localhost:*"]),
  ],
})

export type Session = typeof auth.$Infer.Session
