"use server"

import { ApiClientError } from "@/lib/api/client"
import { expressPost } from "@/lib/api/express"
import { isRoleName, Role, type RoleName } from "@/lib/rbac"

const SELF_ASSIGNABLE_ROLES: readonly RoleName[] = [Role.Waiter, Role.Kitchen]

export async function registerWorkspaceStaffAction(formData: {
  slug: string
  name: string
  email: string
  password: string
  initialRole?: string
}) {
  const requestedRole: RoleName = isRoleName(formData.initialRole)
    ? formData.initialRole
    : Role.Waiter

  if (!SELF_ASSIGNABLE_ROLES.includes(requestedRole)) {
    throw new Error(
      "That role can't be self-assigned. An Admin must grant Manager/Admin access.",
    )
  }

  try {
    await expressPost("/api/v1/auth/staff-signup", {
      name: formData.name.trim(),
      email: formData.email.trim().toLowerCase(),
      password: formData.password,
      role: requestedRole,
    })
    return { success: true }
  } catch (error) {
    if (error instanceof ApiClientError) throw new Error(error.message)
    throw error
  }
}
