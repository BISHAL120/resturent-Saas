/**
 * Frontend API client.
 *
 * Thin wrapper around `fetch` that:
 *   - Includes `credentials: "include"` so Better Auth's session cookie
 *     is sent on every request
 *   - Unwraps the Express API's `{ success, data } | { success: false, error }`
 *     envelope and returns `data` on success
 *   - Throws a typed `ApiClientError` on failure (or HTTP non-2xx)
 *
 * Browser calls stay on the current tenant origin and go through
 * `app/api/[...path]/route.ts`, which proxies to the Express service. Server
 * components use `lib/api/express.ts` instead.
 */

// ────────────────────────────────────────────────────────────────────────
// Error type
// ────────────────────────────────────────────────────────────────────────

export class ApiClientError extends Error {
  readonly status: number
  readonly code: string
  readonly details: unknown

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
  ) {
    super(message)
    this.name = "ApiClientError"
    this.status = status
    this.code = code
    this.details = details
  }
}

// ────────────────────────────────────────────────────────────────────────
// Envelope shape — mirrors the Express API response envelope
// ────────────────────────────────────────────────────────────────────────

type OkEnvelope<T> = { success: true; data: T }
type ErrEnvelope = {
  success: false
  error: { code: string; message: string; details?: unknown }
}
type Envelope<T> = OkEnvelope<T> | ErrEnvelope

// ────────────────────────────────────────────────────────────────────────
// Fetch helper
// ────────────────────────────────────────────────────────────────────────

/**
 * Browser calls must stay on the tenant host: the tenant is resolved from the
 * origin's Host header, so an absolute apex origin would lose tenancy (and be
 * cross-origin). Only server-side callers may use the configured base URL.
 */
const BASE =
  typeof window === "undefined"
    ? (process.env["NEXT_PUBLIC_APP_URL"] ?? "")
    : ""

type FetchInit = Omit<RequestInit, "body"> & {
  json?: unknown
  body?: BodyInit
}

export type { FetchInit }

export async function apiFetch<T = unknown>(
  path: string,
  init: FetchInit = {},
): Promise<T> {
  const { json, body, headers, ...rest } = init
  const isJson = json !== undefined

  const res = await fetch(`${BASE}${path}`, {
    ...rest,
    credentials: "include",
    headers: {
      ...(isJson ? { "Content-Type": "application/json" } : {}),
      Accept: "application/json",
      ...(headers ?? {}),
    },
    body: json !== undefined ? JSON.stringify(json) : body,
    // Server Components pass through; client components always get fresh data.
    cache: rest.cache ?? "no-store",
  })

  // 204 No Content / empty body
  if (res.status === 204) return undefined as T

  // Try to parse the envelope; if parsing fails, raise a generic error.
  let payload: Envelope<T> | null = null
  try {
    payload = (await res.json()) as Envelope<T>
  } catch {
    if (res.ok) return undefined as T
    throw new ApiClientError(
      res.status,
      "PARSE_ERROR",
      `Failed to parse response from ${path}`,
    )
  }

  if (payload && payload.success === true) {
    return payload.data
  }

  // Envelope-shaped error
  if (payload && payload.success === false) {
    if (
      payload.error.code === "TENANT_MISMATCH" &&
      typeof window !== "undefined"
    ) {
      const next = window.location.pathname + window.location.search
      window.location.href =
        "/api/auth/force-signout?next=" + encodeURIComponent(next)
    }
    throw new ApiClientError(
      res.status,
      payload.error.code,
      payload.error.message,
      payload.error.details,
    )
  }

  // Non-envelope error response (e.g. Better Auth's own shape)
  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      "HTTP_ERROR",
      `Request failed: ${res.status} ${res.statusText}`,
    )
  }
  return payload as unknown as T
}

// ────────────────────────────────────────────────────────────────────────
// Convenience helpers
// ────────────────────────────────────────────────────────────────────────

export const api = {
  get: <T>(path: string, init?: FetchInit & { query?: Record<string, unknown> }) => {
    const { query, ...rest } = init ?? {}
    const fullPath = query ? appendQuery(path, query) : path
    return apiFetch<T>(fullPath, { ...rest, method: "GET" })
  },
  post: <T>(path: string, json?: unknown, init?: FetchInit) =>
    apiFetch<T>(path, { ...init, method: "POST", json }),
  patch: <T>(path: string, json?: unknown, init?: FetchInit) =>
    apiFetch<T>(path, { ...init, method: "PATCH", json }),
  put: <T>(path: string, json?: unknown, init?: FetchInit) =>
    apiFetch<T>(path, { ...init, method: "PUT", json }),
  delete: <T>(path: string, init?: FetchInit) =>
    apiFetch<T>(path, { ...init, method: "DELETE" }),
}

function appendQuery(
  path: string,
  query: Record<string, unknown>,
): string {
  const usp = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null) continue
    usp.set(k, String(v))
  }
  const qs = usp.toString()
  if (!qs) return path
  return path.includes("?") ? `${path}&${qs}` : `${path}?${qs}`
}

export function extractErrorMessage(err: unknown): string {
  if (err instanceof ApiClientError) return err.message
  if (err instanceof Error) return err.message
  return "Something went wrong"
}

/**
 * Download a file (CSV export) through the same-origin API proxy. On failure
 * the JSON error envelope is surfaced as an ApiClientError.
 */
export async function downloadFile(
  path: string,
  fallbackName: string,
): Promise<void> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "text/csv, application/json" },
  })

  if (!res.ok) {
    let message = `Request failed: ${res.status} ${res.statusText}`
    let code = "HTTP_ERROR"
    let details: unknown
    try {
      const payload = (await res.json()) as ErrEnvelope
      if (payload?.success === false) {
        code = payload.error.code
        message = payload.error.message
        details = payload.error.details
      }
    } catch {
      // Non-JSON error body; keep the generic message.
    }
    throw new ApiClientError(res.status, code, message, details)
  }

  const blob = await res.blob()
  const disposition = res.headers.get("content-disposition") ?? ""
  const match = /filename="?([^";]+)"?/i.exec(disposition)
  const filename = match?.[1] ?? fallbackName

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

// ────────────────────────────────────────────────────────────────────────
// Query-key factory — single source of truth for cache keys
// ────────────────────────────────────────────────────────────────────────

export const qkeys = {
  all: ["app"] as const,
  overview: {
    today: () => [...qkeys.all, "overview", "today"] as const,
    kds: () => [...qkeys.all, "overview", "kds"] as const,
  },
  orders: {
    list: (params?: Record<string, unknown>) =>
      [...qkeys.all, "orders", "list", params ?? {}] as const,
    detail: (id: string) =>
      [...qkeys.all, "orders", "detail", id] as const,
    items: (id: string) =>
      [...qkeys.all, "orders", "items", id] as const,
  },
  kds: {
    list: (filter?: Record<string, unknown>) =>
      [...qkeys.all, "kds", "list", filter ?? {}] as const,
  },
  tables: {
    list: () => [...qkeys.all, "tables", "list"] as const,
    session: (id: string) =>
      [...qkeys.all, "tables", "session", id] as const,
  },
  waiter: {
    sessions: () => [...qkeys.all, "waiter", "sessions"] as const,
    customers: () => [...qkeys.all, "waiter", "customers"] as const,
  },
  storefront: {
    catalog: () => [...qkeys.all, "storefront", "catalog"] as const,
    item: (slug: string) =>
      [...qkeys.all, "storefront", "item", slug] as const,
    offers: () => [...qkeys.all, "storefront", "offers"] as const,
    reviews: (itemId?: string | null) =>
      [...qkeys.all, "storefront", "reviews", itemId ?? "all"] as const,
    rewards: () => [...qkeys.all, "storefront", "rewards"] as const,
    notifications: () =>
      [...qkeys.all, "storefront", "notifications"] as const,
    orders: () => [...qkeys.all, "storefront", "orders"] as const,
    order: (id: string) =>
      [...qkeys.all, "storefront", "order", id] as const,
  },
  inventory: {
    ingredients: (filter?: Record<string, unknown>) =>
      [...qkeys.all, "inventory", "ingredients", filter ?? {}] as const,
    movements: (id: string) =>
      [...qkeys.all, "inventory", "movements", id] as const,
    recipes: () => [...qkeys.all, "inventory", "recipes"] as const,
    suppliers: () => [...qkeys.all, "inventory", "suppliers"] as const,
    purchaseOrders: (filter?: Record<string, unknown>) =>
      [...qkeys.all, "inventory", "purchase-orders", filter ?? {}] as const,
  },
  finance: {
    sales: (branchId?: string, from?: string, to?: string) =>
      [...qkeys.all, "finance", "sales", branchId ?? "none", from ?? "today", to ?? "now"] as const,
    refunds: (branchId?: string) =>
      [...qkeys.all, "finance", "refunds", branchId ?? "none"] as const,
    cashDrawers: (branchId?: string, status?: string) =>
      [...qkeys.all, "finance", "cash-drawers", branchId ?? "none", status ?? "all"] as const,
    expenses: (branchId?: string, status?: string) =>
      [...qkeys.all, "finance", "expenses", branchId ?? "none", status ?? "all"] as const,
  },
  menu: {
    items: (filter?: Record<string, unknown>) =>
      [...qkeys.all, "menu", "items", filter ?? {}] as const,
    item: (id: string) => [...qkeys.all, "menu", "item", id] as const,
    categories: (menuId?: string) =>
      [...qkeys.all, "menu", "categories", menuId ?? "all"] as const,
    modifierGroups: () =>
      [...qkeys.all, "menu", "modifier-groups"] as const,
    allergens: () => [...qkeys.all, "menu", "allergens"] as const,
  },
  customers: {
    list: (filter?: Record<string, unknown>) =>
      [...qkeys.all, "customers", "list", filter ?? {}] as const,
    detail: (id: string) =>
      [...qkeys.all, "customers", "detail", id] as const,
    loyalty: (id: string) =>
      [...qkeys.all, "customers", "loyalty", id] as const,
  },
  employees: {
    list: (filter?: Record<string, unknown>) =>
      [...qkeys.all, "employees", "list", filter ?? {}] as const,
    detail: (id: string) =>
      [...qkeys.all, "employees", "detail", id] as const,
    shifts: (id: string, filter?: Record<string, unknown>) =>
      [...qkeys.all, "employees", "shifts", id, filter ?? {}] as const,
    attendance: (id: string, filter?: Record<string, unknown>) =>
      [...qkeys.all, "employees", "attendance", id, filter ?? {}] as const,
  },
  serviceRequests: {
    list: (filter?: Record<string, unknown>) =>
      [...qkeys.all, "service-requests", "list", filter ?? {}] as const,
  },
  offers: {
    list: (filter?: Record<string, unknown>) =>
      [...qkeys.all, "offers", "list", filter ?? {}] as const,
    detail: (id: string) =>
      [...qkeys.all, "offers", "detail", id] as const,
    redemptions: (id: string) =>
      [...qkeys.all, "offers", "redemptions", id] as const,
  },
  organizations: {
    detail: (id: string) =>
      [...qkeys.all, "organizations", "detail", id] as const,
  },
  manager: {
    events: (filter?: Record<string, unknown>) =>
      [...qkeys.all, "manager", "events", filter ?? {}] as const,
    operations: () => [...qkeys.all, "manager", "operations"] as const,
    floor: () => [...qkeys.all, "manager", "floor"] as const,
  },
}