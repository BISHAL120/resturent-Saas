import * as z from "zod"

/** Keep request bodies small; the form only needs a few short fields. */
export const WORKSPACE_BODY_LIMIT_BYTES = 16 * 1024

export const workspaceSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Workspace name must be at least 2 characters.")
      .max(100, "Workspace name must be at most 100 characters."),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, "Subdomain must be at least 3 characters.")
      .max(40, "Subdomain must be at most 40 characters."),
    plan: z.enum(["Starter", "Growth", "Pro"]),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Enter a valid email address.")
      .optional(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password must be at most 128 characters.")
      .optional(),
    userName: z
      .string()
      .trim()
      .min(1, "Your name is required.")
      .max(100, "Your name must be at most 100 characters.")
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!!data.email !== !!data.password) {
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message: "Email and password must be provided together.",
      })
    }
  })

export type WorkspaceInput = z.infer<typeof workspaceSchema>
