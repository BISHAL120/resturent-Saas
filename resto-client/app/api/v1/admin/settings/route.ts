import { defineRoute } from "@/lib/platform/http"
import {
  getSettings,
  settingsContract,
  updateSettingsContract,
  updateWorkspaceSettings,
} from "@/modules/identity"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(settingsContract, async ({ ctx }) => {
  return getSettings(ctx)
})

export const PATCH = defineRoute(
  updateSettingsContract,
  async ({ ctx, body, requestId }) => {
    return updateWorkspaceSettings(ctx, body, requestId)
  },
)
