"use client"

export type TenantBinding = {
  organizationId: string | null
  error: string | null
}

/**
 * Tenancy is resolved from the request host on the server, and Better Auth
 * sessions are host-only cookies. Signing in on `{slug}.{root}` therefore
 * already binds the session to that workspace; there is no separate active
 * organization to set. Panel guards still verify membership and role.
 */
export async function bindSessionToTenant(
  slug: string
): Promise<TenantBinding> {
  void slug
  return { organizationId: null, error: null }
}
