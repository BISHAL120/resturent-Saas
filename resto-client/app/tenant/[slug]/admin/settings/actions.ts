"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { prisma } from "@/lib/prisma"
import { Role } from "@/lib/rbac"
import { requireRole } from "@/lib/tenant/server"

const updateOrgSchema = z.object({
  name: z.string().trim().min(1).max(100),
  timezone: z.string().trim().min(1).max(100),
  defaultCurrency: z.enum(["USD", "BDT"]),
})

export type UpdateOrgResult = { success: true } | { success: false; error: string }

/**
 * Server action: update the current tenant's organization profile.
 * Admin-only; `requireRole` redirects unauthorized callers.
 */
export async function updateOrganizationAction(input: {
  name: string
  timezone: string
  defaultCurrency: string
}): Promise<UpdateOrgResult> {
  // Outside the try/catch: `redirect()` throws a control-flow error that
  // must not be swallowed by the catch below.
  const ctx = await requireRole(Role.Admin)

  try {
    const parsed = updateOrgSchema.safeParse(input)
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Invalid organization details",
      }
    }

    await prisma.organization.update({
      where: { id: ctx.tenant.id },
      data: parsed.data,
    })

    revalidatePath("/admin/settings")
    return { success: true }
  } catch {
    return { success: false, error: "Failed to update organization" }
  }
}
