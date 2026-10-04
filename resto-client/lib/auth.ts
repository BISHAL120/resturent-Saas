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
import { nextCookies } from "better-auth/next-js"
import { organization } from "better-auth/plugins"

import { prisma } from "@/lib/prisma"

const secret = process.env.BETTER_AUTH_SECRET
if (!secret && process.env.NODE_ENV === "production") {
  throw new Error("BETTER_AUTH_SECRET is required in production")
}

export const auth = betterAuth({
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
  },

  // Multi-tenant membership — the workhorse of the SaaS layer.
  // See https://better-auth.com/docs/plugins/organization
  plugins: [
    organization({
      // Allow any signed-in user to create their first org (typical
      // self-serve SaaS onboarding). Tighten per plan later.
      allowUserToCreateOrganization: true,

      // Membership defaults.
      organizationLimit: 50,
      membershipLimit: 200,
      creatorRole: "owner",

      // Invitations expire after 7 days instead of default 48h
      // (better UX for restaurant teams).
      invitationExpiresIn: 60 * 60 * 24 * 7,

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
    }),

    // MUST be last per Better Auth docs — handles cookie writes for RSCs
    // and server actions so `getSession()` reflects fresh state.
    nextCookies(),
  ],

  // Session lifetime & rotation.
  session: {
    expiresIn: 60 * 60 * 24 * 7,     // 7 days
    updateAge: 60 * 60 * 24,          // refresh once per day
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,                 // 5 min cache for RSC perf
    },
  },

  advanced: {
    cookiePrefix: "rmp",              // Restaurant Management Platform
  },

  // Trusted origins for CSRF + same-site cookie scoping.
  trustedOrigins: [
    process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
    // Dev servers change ports easily (3000 busy, 3001, a preview build…).
    // Widen only local loopback, and only outside production.
    ...(process.env.NODE_ENV === "production"
      ? []
      : ["http://localhost:*", "http://127.0.0.1:*"]),
  ],
})

export type Session = typeof auth.$Infer.Session
