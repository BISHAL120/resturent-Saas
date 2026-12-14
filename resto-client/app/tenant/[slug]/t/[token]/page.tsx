"use client"

/**
 * Table QR entry point: `https://<slug>.<root>/t/<token>`.
 *
 * Resolves the signed token through the public API, stores the table binding
 * for this tenant in sessionStorage, then redirects to the storefront with the
 * table chip. Invalid, revoked or rotated codes show a friendly error and are
 * never bound.
 */
import * as React from "react"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useQuery } from "@tanstack/react-query"

import { Button } from "@/components/ui/button"
import { ApiClientError, apiFetch } from "@/lib/api/client"
import { qrErrorCopy, saveTableBinding } from "@/lib/table-binding"

type ResolvedTable = {
  organization: { slug: string; name: string }
  branch: { id: string; name: string }
  table: { id: string; label: string; zone: string; seats: number }
}

export default function TableQrPage({
  params,
}: {
  params: Promise<{ slug: string; token: string }>
}) {
  const { slug, token } = React.use(params)
  const router = useRouter()
  const saved = React.useRef(false)

  const query = useQuery({
    queryKey: ["guest", "qr", slug, token],
    queryFn: () =>
      apiFetch<ResolvedTable>(
        "/api/v1/public/qr/" + encodeURIComponent(token),
      ),
    retry: false,
    staleTime: 0,
  })

  React.useEffect(() => {
    if (!query.data || saved.current) return
    saved.current = true
    saveTableBinding(slug, {
      tableId: query.data.table.id,
      label: query.data.table.label,
      token,
    })
    router.replace("/")
  }, [query.data, slug, token, router])

  if (query.isPending || query.data) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
        <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm text-muted-foreground">Opening your table…</p>
      </main>
    )
  }

  const code =
    query.error instanceof ApiClientError ? query.error.code : "ERROR"
  const { title, message } = qrErrorCopy(code)

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="rounded-2xl border border-border bg-card p-6">
        <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
        <div className="mt-5 flex justify-center gap-2">
          <Button variant="outline" className="rounded-xl" asChild>
            <Link href="/">Go to menu</Link>
          </Button>
          <Button className="rounded-xl" asChild>
            <Link href="/checkout">Order takeaway</Link>
          </Button>
        </div>
      </div>
    </main>
  )
}
