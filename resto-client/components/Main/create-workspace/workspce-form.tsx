"use client"

import * as React from "react"

import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm, useWatch } from "react-hook-form"
import { EyeClosed, EyeIcon } from "lucide-react"
import * as z from "zod"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { PLANS } from "@/lib/plans"
import {
  ROOT_DOMAIN,
  slugify,
  validateSlug,
  type SlugCheck,
} from "@/lib/tenant/domain"

const workspaceFormSchema = z.object({
  workspaceName: z
    .string()
    .trim()
    .min(2, "Restaurant name must be at least 2 characters.")
    .max(100, "Restaurant name must be at most 100 characters."),
  slug: z
    .string()
    .trim()
    .min(3, "Subdomain must be at least 3 characters.")
    .max(40, "Subdomain must be at most 40 characters.")
    .superRefine((value, ctx) => {
      const result = validateSlug(value)
      if (!result.ok) {
        ctx.addIssue({
          code: "custom",
          message: result.reason,
        })
      }
    }),
  plan: z.enum(["Starter", "Growth", "Pro"]),
  name: z.string().trim().min(1, "Your name is required.").max(100),
  email: z.string().trim().email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be at most 128 characters."),
})

type WorkspaceFormValues = z.infer<typeof workspaceFormSchema>

const DEFAULT_VALUES: WorkspaceFormValues = {
  workspaceName: "",
  slug: "",
  plan: "Growth",
  name: "",
  email: "",
  password: "",
}

export function WorkspaceForm() {
  const [showPassword, setShowPassword] = React.useState(false)
  const slugManuallyEdited = React.useRef(false)

  const form = useForm<WorkspaceFormValues>({
    resolver: zodResolver(workspaceFormSchema),
    defaultValues: DEFAULT_VALUES,
    mode: "onTouched",
  })

  const slug = useWatch({ control: form.control, name: "slug" })
  const slugCheck: SlugCheck | null = slug ? validateSlug(slug) : null

  function onSubmit(values: WorkspaceFormValues) {
    // TODO: replace with the workspace creation request.
    console.log("Workspace form submitted:", {
      ...values,
      password: "[redacted]",
    })
  }

  return (
    <div className="mt-8 space-y-6 rounded-2xl border border-border bg-card px-6 py-8 shadow-sm sm:px-10">
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FieldSet>
          <FieldLegend className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            1. Select Subscription Tier (14-Day Free Trial)
          </FieldLegend>

          <Controller
            name="plan"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {PLANS.map((plan) => {
                    const isSelected = field.value === plan.id
                    return (
                      <button
                        type="button"
                        key={plan.id}
                        aria-pressed={isSelected}
                        onClick={() => field.onChange(plan.id)}
                        className={`flex flex-col rounded-xl border p-3 text-left transition-all ${
                          isSelected
                            ? "border-primary bg-primary/5 ring-2 ring-primary/20 shadow-xs"
                            : "border-border bg-card hover:bg-muted/30"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="text-xs font-semibold text-foreground">
                            {plan.name}
                          </span>
                          {plan.highlighted && (
                            <Badge
                              variant="secondary"
                              className="h-4 px-1.5 py-0 text-[10px]"
                            >
                              Popular
                            </Badge>
                          )}
                        </div>
                        <div className="mt-1 text-sm font-bold text-foreground">
                          ${plan.priceMonthly}
                          <span className="text-[11px] font-normal text-muted-foreground">
                            /mo
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-[11px] text-muted-foreground">
                          {plan.tagline}
                        </p>
                      </button>
                    )
                  })}
                </div>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </FieldSet>

        <section className="space-y-3 border-t border-border pt-6">
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            2. Workspace &amp; Subdomain Details
          </h2>

          <FieldGroup>
            <Controller
              name="workspaceName"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="workspaceName">
                    Restaurant / Business Name
                  </FieldLabel>
                  <Input
                    {...field}
                    id="workspaceName"
                    aria-invalid={fieldState.invalid}
                    autoComplete="organization"
                    placeholder="e.g. Acme Bistro, Bella Italia"
                    onChange={(event) => {
                      field.onChange(event)
                      if (!slugManuallyEdited.current) {
                        const nextSlug = slugify(event.target.value)
                        form.setValue("slug", nextSlug, {
                          shouldDirty: true,
                          // Clear a previous "too short" error as soon as the
                          // generated slug becomes valid.
                          shouldValidate: nextSlug.length >= 3,
                        })
                      }
                    }}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="slug"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="slug">Unique Subdomain</FieldLabel>
                  <div className="relative">
                    <Input
                      {...field}
                      id="slug"
                      aria-invalid={fieldState.invalid}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="acme"
                      className="pr-40 font-mono"
                      onChange={(event) => {
                        slugManuallyEdited.current = true
                        field.onChange(
                          event.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9-]/g, "")
                        )
                      }}
                    />
                    <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 font-mono text-[11px] text-muted-foreground">
                      .{ROOT_DOMAIN}
                    </span>
                  </div>
                  {fieldState.invalid ? (
                    <FieldError errors={[fieldState.error]} />
                  ) : (
                    <FieldDescription className="font-mono text-[11px]">
                      {slugCheck?.ok
                        ? `Workspace URL: http://${slug}.${ROOT_DOMAIN}`
                        : "3–40 characters: lowercase letters, numbers and dashes."}
                    </FieldDescription>
                  )}
                </Field>
              )}
            />
          </FieldGroup>
        </section>

        <section className="space-y-3 border-t border-border pt-6">
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            3. Admin Owner Account
          </h2>

          <FieldGroup>
            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="name">Your Name</FieldLabel>
                  <Input
                    {...field}
                    id="name"
                    aria-invalid={fieldState.invalid}
                    autoComplete="name"
                    placeholder="Jane Doe"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Controller
                name="email"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="email">Work Email</FieldLabel>
                    <Input
                      {...field}
                      id="email"
                      type="email"
                      aria-invalid={fieldState.invalid}
                      autoComplete="email"
                      placeholder="owner@acme.com"
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              <Controller
                name="password"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="password">Password</FieldLabel>
                    <div className="relative">
                      <Input
                        {...field}
                        id="password"
                        type={showPassword ? "text" : "password"}
                        aria-invalid={fieldState.invalid}
                        autoComplete="new-password"
                        placeholder="8+ characters"
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        {showPassword ? (
                          <EyeIcon className="size-4" />
                        ) : (
                          <EyeClosed className="size-4" />
                        )}
                      </button>
                    </div>
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
            </div>
          </FieldGroup>
        </section>

        <Button
          type="submit"
          className="w-full rounded-xl"
          size="lg"
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting
            ? "Creating your workspace…"
            : "Create Workspace & Start Free Trial"}
        </Button>

        <p className="text-center text-[11px] text-muted-foreground">
          For now, submitting logs the form values to the browser console.
        </p>
      </form>

      <div className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
        Already have a workspace?{" "}
        <Link
          href="/sign-in"
          className="font-semibold text-foreground hover:underline"
        >
          Sign In
        </Link>
      </div>
    </div>
  )
}

export default WorkspaceForm
