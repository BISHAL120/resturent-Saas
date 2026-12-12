/**
 * Better Auth instance — authentication only.
 *
 * Better Auth owns User, Session, Account and Verification. Tenancy and
 * authorization (Organization, Member, Invitation, roles, activation and
 * subscription gating) are owned by the application services.
 */
import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { oneTimeToken } from "better-auth/plugins"

import { env } from "@/config/env"
import { prisma } from "@/lib/prisma"
import { logger } from "@/core/logging/logger"
import { ROOT_DOMAIN } from "@/lib/tenant/domain"

const e = env()

const trustedOrigins = Array.from(
  new Set([
    e.BETTER_AUTH_URL,
    `http://${ROOT_DOMAIN}`,
    `https://${ROOT_DOMAIN}`,
    `http://*.${ROOT_DOMAIN}`,
    `https://*.${ROOT_DOMAIN}`,
    ...e.trustedOrigins,
  ]),
)

export const auth = betterAuth({
  secret: e.BETTER_AUTH_SECRET,
  baseURL: e.BETTER_AUTH_URL,
  basePath: "/api/auth",

  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    sendResetPassword: async ({ user }) => {
      // No email provider yet. Never log the reset URL or token.
      logger.info({ email: user.email }, "password reset requested")
    },
    revokeSessionsOnPasswordReset: true,
  },

  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: e.AUTH_RATE_LIMIT },
      "/sign-up/email": { window: 60, max: e.AUTH_RATE_LIMIT },
      "/one-time-token/generate": { window: 60, max: e.AUTH_RATE_LIMIT },
      "/one-time-token/verify": { window: 60, max: e.AUTH_RATE_LIMIT },
    },
  },

  plugins: [
    oneTimeToken({
      expiresIn: 3,
      storeToken: "hashed",
    }),
  ],

  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: false,
    },
  },

  advanced: {
    cookiePrefix: "rmp",
    useSecureCookies: e.NODE_ENV === "production" ? true : e.COOKIE_SECURE,
  },

  trustedOrigins,
})

export type Session = typeof auth.$Infer.Session
