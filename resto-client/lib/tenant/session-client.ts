"use client"

import { authClient } from "@/lib/auth-client"

export type TenantBinding = {
  organizationId: string | null
  error: string | null
}

/**
 * Bind the current host's session to one workspace. A session is only valid
 * for the tenant it was created on; visiting another workspace requires a
 * fresh sign-in.
 *
 * A user who is not a member yet (for example, an invitation invitee) gets
 * `organizationId: null` with no error. They may authenticate and accept the
 * invitation, but the panel guards will still deny workspace data.
 */
export async function bindSessionToTenant(
  slug: string
): Promise<TenantBinding> {
  const result = await authClient.organization.list()
  if (result.error) {
    return {
      organizationId: null,
      error: result.error.message ?? "Could not load workspaces.",
    }
  }

  const organization = result.data?.find(
    (candidate) => candidate.slug === slug.toLowerCase()
  )
  if (!organization) return { organizationId: null, error: null }

  const active = await authClient.organization.setActive({
    organizationId: organization.id,
  })
  if (active.error) {
    return {
      organizationId: null,
      error: active.error.message ?? "Could not bind this workspace.",
    }
  }
  return { organizationId: organization.id, error: null }
}
