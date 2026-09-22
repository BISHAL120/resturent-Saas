/**
 * `useApiMutation` — wrap react-query mutations with `useTransition` so
 * the pending state is a single `useTransition` (works with React's
 * concurrent rendering) instead of per-mutation booleans. Also
 * invalidates a list of query keys on success.
 *
 * Usage:
 *   const { mutate, pending } = useApiMutation<MyDto, ApiClientError>({
 *     invalidate: [qkeys.orders.list()],
 *     onSuccess: (data) => toast.success("Saved"),
 *   })
 *   mutate({ path: "/api/orders", json: { ... } })
 */
"use client"

import * as React from "react"

import {
  useMutation,
  useQueryClient,
  type UseMutationOptions,
} from "@tanstack/react-query"

import { apiFetch, type FetchInit } from "./client"

type Vars = { path: string; method?: string; json?: unknown; init?: FetchInit }
type Data = unknown

export function useApiMutation<TData = Data, TError = Error>(
  options: Omit<UseMutationOptions<TData, TError, Vars>, "mutationFn"> & {
    invalidate?: ReadonlyArray<readonly unknown[]>
  },
) {
  const qc = useQueryClient()
  const [pending, startTransition] = React.useTransition()

  // Pull user-supplied callbacks out of options so we can wrap onSuccess
  // and re-invoke them inside `startTransition` for cleaner pending UI.
  const { invalidate, onSuccess, onError, onSettled, ...rest } = options

  const mutation = useMutation<TData, TError, Vars>({
    ...rest,
    mutationFn: async (vars: Vars) => {
      return apiFetch<TData>(vars.path, {
        ...vars.init,
        method: vars.method ?? "POST",
        json: vars.json,
      })
    },
    onSuccess: (data, vars, onMutateResult, context) => {
      if (invalidate) {
        for (const k of invalidate)
          qc.invalidateQueries({ queryKey: k as readonly unknown[] })
      }
      if (onSuccess) {
        startTransition(() => {
          onSuccess(data, vars, onMutateResult, context)
        })
      }
    },
    onError,
    onSettled,
  })

  return { ...mutation, pending }
}
