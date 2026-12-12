-- Move tenancy and authorization fully into the application.
-- Better Auth keeps User/Session/Account/Verification only.

-- Invitations now carry the roles the member receives on acceptance.
ALTER TABLE "Invitation"
  ADD COLUMN "roles" "RoleType"[] NOT NULL DEFAULT ARRAY[]::"RoleType"[];

-- Better Auth's organization role and the mirrored app role are gone.
ALTER TABLE "Invitation" DROP COLUMN "role";
ALTER TABLE "Member" DROP COLUMN "role";

-- The tenant is resolved from the validated host plus membership.
ALTER TABLE "Session" DROP COLUMN "activeOrganizationId";
