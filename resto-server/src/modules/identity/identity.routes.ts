import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import {
  acceptInvitationContract,
  billingContract,
  createInvitationContract,
  listInvitationsContract,
  membersContract,
  revokeInvitationContract,
  settingsContract,
  updateMemberRolesContract,
  updateSettingsContract,
} from "./identity.contracts"
import {
  acceptInvitationController,
  createInvitationController,
  getBillingController,
  getSettingsController,
  listInvitationsController,
  listMembersController,
  revokeInvitationController,
  updateMemberController,
  updateSettingsController,
} from "./identity.controller"

export const identityRouter = Router()

identityRouter.get("/api/v1/admin/settings", defineRoute(settingsContract, getSettingsController))
identityRouter.patch(
  "/api/v1/admin/settings",
  defineRoute(updateSettingsContract, updateSettingsController),
)
identityRouter.get("/api/v1/admin/members", defineRoute(membersContract, listMembersController))
identityRouter.patch(
  "/api/v1/admin/members/:memberId",
  defineRoute(updateMemberRolesContract, updateMemberController),
)
identityRouter.get(
  "/api/v1/admin/invitations",
  defineRoute(listInvitationsContract, listInvitationsController),
)
identityRouter.post(
  "/api/v1/admin/invitations",
  defineRoute(createInvitationContract, createInvitationController),
)
identityRouter.delete(
  "/api/v1/admin/invitations/:invitationId",
  defineRoute(revokeInvitationContract, revokeInvitationController),
)
identityRouter.post(
  "/api/v1/invitations/:invitationId/accept",
  defineRoute(acceptInvitationContract, acceptInvitationController),
)
identityRouter.get("/api/v1/admin/billing", defineRoute(billingContract, getBillingController))
