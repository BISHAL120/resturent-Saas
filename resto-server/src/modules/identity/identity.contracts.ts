/**
 * Identity contracts: zod schemas + route metadata. Pure module — safe to
 * import from the documentation generator.
 */
import { z } from "zod"

const adminAuth = { kind: "roles", roles: ["Admin"] } as const

export const settingsContract = {
  method: "GET" as const,
  path: "/api/v1/admin/settings",
  summary: "Read the current workspace settings.",
  auth: adminAuth,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const,
  doc: {
    success: {
      success: true,
      data: {
        id: "org_01HX",
        name: "Acme Bistro",
        slug: "acme-bistro",
        timezone: "America/Los_Angeles",
        defaultCurrency: "USD",
      },
    },
  },
}

export const updateSettingsBody = z
  .object({
    name: z.string().trim().min(1).max(100),
    timezone: z.string().trim().min(1).max(100),
    defaultCurrency: z.enum(["USD", "BDT"]),
  })
  .strict()

export const updateSettingsContract = {
  method: "PATCH" as const,
  path: "/api/v1/admin/settings",
  summary: "Update workspace name, timezone and default currency.",
  auth: adminAuth,
  body: updateSettingsBody,
  errors: [
    "VALIDATION_ERROR",
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "TENANT_NOT_FOUND",
  ] as const,
  doc: {
    body: { name: "Acme Bistro", timezone: "America/Los_Angeles", defaultCurrency: "USD" },
    success: {
      success: true,
      data: {
        id: "org_01HX",
        name: "Acme Bistro",
        slug: "acme-bistro",
        timezone: "America/Los_Angeles",
        defaultCurrency: "USD",
      },
    },
  },
}

export const membersContract = {
  method: "GET" as const,
  path: "/api/v1/admin/members",
  summary: "List workspace members with their roles.",
  auth: adminAuth,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const,
  doc: {
    success: {
      success: true,
      data: [
        {
          id: "mem_01HX",
          userId: "usr_01HX",
          name: "Riley Davis",
          email: "riley@acme.test",
          role: "admin",
          roles: ["Admin"],
          isActive: true,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    },
  },
}

export const memberParams = z
  .object({ memberId: z.string().min(1).max(64) })
  .strict()

export const updateMemberRolesBody = z
  .object({
    roles: z
      .array(z.enum(["Admin", "Manager", "Waiter", "Kitchen"]))
      .min(1)
      .max(4)
      .optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((value) => value.roles !== undefined || value.isActive !== undefined, {
    message: "Provide roles or isActive.",
  })

export const updateMemberRolesContract = {
  method: "PATCH" as const,
  path: "/api/v1/admin/members/[memberId]",
  summary: "Replace a member's roles or activation (last-admin protected).",
  auth: adminAuth,
  params: memberParams,
  body: updateMemberRolesBody,
  errors: [
    "VALIDATION_ERROR",
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "NOT_FOUND",
    "STATE_CONFLICT",
    "TENANT_NOT_FOUND",
  ] as const,
  doc: {
    body: { roles: ["Manager"], isActive: true },
    success: {
      success: true,
      data: {
        id: "mem_01HX",
        userId: "usr_01HX",
        name: "Sara Chen",
        email: "sara@acme.test",
        role: "member",
        roles: ["Manager", "Waiter"],
        isActive: true,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    },
  },
}

export const invitationParams = z
  .object({ invitationId: z.string().min(1).max(64) })
  .strict()

const invitationRole = z.enum(["Admin", "Manager", "Waiter", "Kitchen"])

export const createInvitationBody = z
  .object({
    email: z.string().trim().toLowerCase().email().max(200),
    roles: z.array(invitationRole).min(1).max(4),
  })
  .strict()

export const listInvitationsContract = {
  method: "GET" as const,
  path: "/api/v1/admin/invitations",
  summary: "List pending workspace invitations.",
  auth: adminAuth,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const,
}

export const createInvitationContract = {
  method: "POST" as const,
  path: "/api/v1/admin/invitations",
  summary: "Invite a teammate by email and assign their roles.",
  auth: adminAuth,
  body: createInvitationBody,
  successStatus: 201,
  errors: [
    "VALIDATION_ERROR",
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "DUPLICATE",
    "STATE_CONFLICT",
    "TENANT_NOT_FOUND",
  ] as const,
  doc: {
    body: { email: "sara@acme.test", roles: ["Manager"] },
    success: {
      success: true,
      data: {
        id: "inv_01HX",
        email: "sara@acme.test",
        roles: ["Manager"],
        status: "pending",
        expiresAt: "2026-01-08T00:00:00.000Z",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    },
  },
}

export const revokeInvitationContract = {
  method: "DELETE" as const,
  path: "/api/v1/admin/invitations/[invitationId]",
  summary: "Revoke a pending invitation.",
  auth: adminAuth,
  params: invitationParams,
  errors: [
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "NOT_FOUND",
    "TENANT_NOT_FOUND",
  ] as const,
}

export const acceptInvitationContract = {
  method: "POST" as const,
  path: "/api/v1/invitations/[invitationId]/accept",
  summary: "Accept a workspace invitation and receive its roles.",
  auth: { kind: "session" } as const,
  params: invitationParams,
  rateLimit: { limit: 10, windowMs: 60_000 },
  errors: [
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "NOT_FOUND",
    "STATE_CONFLICT",
    "TENANT_NOT_FOUND",
  ] as const,
  doc: {
    success: {
      success: true,
      data: {
        id: "mem_01HX",
        userId: "usr_01HX",
        name: "Riley Davis",
        email: "riley@acme.test",
        role: "member",
        roles: ["Manager"],
        isActive: true,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    },
  },
}

export const billingContract = {
  method: "GET" as const,
  path: "/api/v1/admin/billing",
  summary: "Read the workspace subscription plan, status and period.",
  auth: adminAuth,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const,
}

/** Contract registry consumed by the API documentation generator. */
export const contracts = [
  settingsContract,
  updateSettingsContract,
  membersContract,
  updateMemberRolesContract,
  listInvitationsContract,
  createInvitationContract,
  revokeInvitationContract,
  acceptInvitationContract,
  billingContract,
] as const