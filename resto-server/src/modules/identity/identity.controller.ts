import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  acceptInvitation,
  getBilling,
  getSettings,
  inviteMember,
  listInvitations,
  listWorkspaceMembers,
  revokeInvitation,
  updateMember,
  updateWorkspaceSettings,
} from "./identity.service"
import {
  createInvitationBody,
  invitationParams,
  memberParams,
  updateMemberRolesBody,
  updateSettingsBody,
} from "./identity.contracts"

export const getSettingsController: Controller = async ({ ctx }) =>
  getSettings(ctx)

export const updateSettingsController: Controller<
  z.infer<typeof updateSettingsBody>
> = async ({ ctx, body, requestId }) =>
  updateWorkspaceSettings(ctx, body, requestId)

export const listMembersController: Controller = async ({ ctx }) =>
  listWorkspaceMembers(ctx)

export const updateMemberController: Controller<
  z.infer<typeof updateMemberRolesBody>,
  unknown,
  z.infer<typeof memberParams>
> = async ({ ctx, params, body, requestId }) =>
  updateMember(ctx, params.memberId, body, requestId)

export const listInvitationsController: Controller = async ({ ctx }) =>
  listInvitations(ctx)

export const createInvitationController: Controller<
  z.infer<typeof createInvitationBody>
> = async ({ ctx, body, requestId }) =>
  inviteMember(ctx, body.email, body.roles, requestId)

export const acceptInvitationController: Controller<
  unknown,
  unknown,
  z.infer<typeof invitationParams>
> = async ({ ctx, params, requestId }) =>
  acceptInvitation(ctx, params.invitationId, requestId)

export const revokeInvitationController: Controller<
  unknown,
  unknown,
  z.infer<typeof invitationParams>
> = async ({ ctx, params, requestId }) =>
  revokeInvitation(ctx, params.invitationId, requestId)

export const getBillingController: Controller = async ({ ctx }) =>
  getBilling(ctx)
