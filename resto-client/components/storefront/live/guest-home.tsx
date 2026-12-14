"use client"

/**
 * Guest storefront home — branch header with live open state, featured items,
 * searchable menu and a local cart.
 */
import * as React from "react"

import Link from "next/link"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/dashboard/empty-state"
import { Input } from "@/components/ui/input"
import { cartCount, cartSubtotal, stepCart } from "@/lib/cart"
import { brandStyle } from "@/lib/brand"
import { formatMoney } from "@/lib/format"
import {
  currentTenantSlug,
  readTableBinding,
  saveTableBinding,
  type TableBinding,
} from "@/lib/table-binding"
import {
  featuredItems,
  filterMenuItems,
  mapsHref,
  nextOpeningLabel,
  socialEntries,
} from "@/lib/storefront"

import { setCartItems, useCart } from "./cart-store"
import { GuestContactSheet } from "./contact-sheet"
import type { GuestBranch, GuestMenuItem } from "./types"
import {
  useGuestBranch,
  useGuestMenu,
  useGuestOffers,
  useGuestReviews,
} from "./queries"

export function GuestHome() {
  const menu = useGuestMenu()
  const branchQuery = useGuestBranch()
  const offers = useGuestOffers()
  const reviews = useGuestReviews(3)
  const cart = useCart()
  const [categoryId, setCategoryId] = React.useState<string | null>(null)
  const [search, setSearch] = React.useState("")
  const [table, setTable] = React.useState<TableBinding | null>(null)

  // A scanned QR stores a signed table binding. Legacy ?table= links keep the
  // previous manual selection behaviour by storing a token-less binding.
  React.useEffect(() => {
    const slug = currentTenantSlug()
    if (!slug) return
    const queryTable = new URLSearchParams(window.location.search).get("table")
    const stored = readTableBinding(slug)

    if (queryTable) {
      if (stored && stored.tableId === queryTable) {
        setTable(stored)
        return
      }
      const manual: TableBinding = {
        tableId: queryTable,
        label: null,
        token: null,
      }
      saveTableBinding(slug, manual)
      setTable(manual)
      return
    }
    if (stored) setTable(stored)
  }, [])

  const categories = menu.data?.categories ?? []
  const active =
    categories.find((category) => category.id === categoryId) ?? categories[0] ?? null
  const items = categories.flatMap((category) => category.items)
  const featured = featuredItems(categories)
  const searching = search.trim().length > 0
  const visible = searching ? filterMenuItems(items, search) : active?.items ?? []
  const count = cartCount(cart.items)
  const subtotal = cartSubtotal(cart.items, items)
  const currency = menu.data?.currency ?? branchQuery.data?.currency ?? "USD"
  const brandVars = brandStyle(menu.data?.primaryColor) as
    | React.CSSProperties
    | undefined
  const branch = branchQuery.data

  function add(item: GuestMenuItem) {
    setCartItems(stepCart(cart.items, item.id, 1))
  }

  return (
    <div
      className="mx-auto min-h-screen max-w-5xl px-4 pb-24 pt-6"
      style={brandVars}
    >
      <BranchHeader branch={branch} fallbackName={menu.data?.name} />

      {table && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
          <span className="font-semibold">
            {table.label ? "Table " + table.label : "Table selected"}
          </span>
          <span className="text-muted-foreground">
            {table.token ? "QR verified" : "Manual selection"}
          </span>
        </div>
      )}

      <header className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Menu
          </p>
          <h2 className="text-lg font-semibold tracking-tight">Order something good</h2>
        </div>
        <nav className="flex items-center gap-2">
          <Button variant="outline" className="rounded-xl" asChild>
            <Link href="/profile">Profile</Link>
          </Button>
          <Button variant="outline" className="rounded-xl" asChild>
            <Link href="/reserve">Reserve</Link>
          </Button>
          <Button variant="outline" className="rounded-xl" asChild>
            <Link href="/orders">My orders</Link>
          </Button>
          <GuestContactSheet />
          <Button className="rounded-xl" asChild>
            <Link href="/cart">Cart · {count}</Link>
          </Button>
        </nav>
      </header>

      {(offers.data?.length ?? 0) > 0 && (
        <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
          {offers.data?.map((offer) => (
            <div
              key={offer.id}
              className="shrink-0 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2"
            >
              <p className="font-mono text-xs font-semibold text-primary">{offer.code}</p>
              <p className="text-xs text-muted-foreground">{offer.title}</p>
            </div>
          ))}
        </div>
      )}

      {featured.length > 0 && !searching && (
        <section className="mt-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Featured</h2>
            <span className="text-xs text-muted-foreground">Chef&apos;s picks</span>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {featured.map((item) => (
              <MenuCard
                key={item.id}
                item={item}
                currency={currency}
                onAdd={() => add(item)}
              />
            ))}
          </div>
        </section>
      )}

      {(reviews.data?.count ?? 0) > 0 && (
        <section className="mt-6 rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Guest reviews</h2>
            <p className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">
                {reviews.data?.average?.toFixed(1)}
              </span>{" "}
              / 5 · {reviews.data?.count} review
              {reviews.data?.count === 1 ? "" : "s"}
            </p>
          </div>
          <ul className="mt-3 space-y-3">
            {reviews.data?.items.map((review) => (
              <li key={review.id} className="text-xs">
                <p className="font-medium text-amber-600">
                  {"★".repeat(review.rating)}
                  <span className="text-muted-foreground">
                    {"★".repeat(Math.max(0, 5 - review.rating))}
                  </span>
                </p>
                {review.text && (
                  <p className="mt-0.5 text-muted-foreground">{review.text}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-6">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search the menu"
          aria-label="Search the menu"
          className="rounded-xl"
        />
      </div>

      {menu.isError ? (
        <div className="mt-6 rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {menu.error instanceof Error ? menu.error.message : "Could not load the menu."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void menu.refetch()}>
            Retry
          </Button>
        </div>
      ) : menu.isPending ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-border bg-muted/30" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="Menu is being prepared"
            description="No dishes are available right now. Please ask a member of staff."
          />
        </div>
      ) : (
        <>
          {!searching && (
            <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1">
              {categories.map((category) => (
                <Button
                  key={category.id}
                  size="sm"
                  variant={category.id === active?.id ? "default" : "outline"}
                  className="h-8 shrink-0 rounded-lg text-xs"
                  onClick={() => setCategoryId(category.id)}
                >
                  {category.name}
                </Button>
              ))}
            </div>
          )}

          {visible.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="No matching dishes"
                description="Try a different search term or browse a category."
              />
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {visible.map((item) => (
                <MenuCard
                  key={item.id}
                  item={item}
                  currency={currency}
                  onAdd={() => add(item)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {count > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-border bg-card/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <p className="text-sm">
              <span className="font-semibold">{count}</span> item
              {count === 1 ? "" : "s"} · {formatMoney(subtotal, currency)}
            </p>
            <Button className="rounded-xl" asChild>
              <Link href="/cart">View cart</Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function BranchHeader({
  branch,
  fallbackName,
}: {
  branch: GuestBranch | undefined
  fallbackName: string | undefined
}) {
  const name = branch?.name ?? fallbackName ?? "Our restaurant"
  const socials = socialEntries(branch?.socialLinks)
  const nextOpen = branch
    ? nextOpeningLabel(branch.status.nextOpenAt, branch.timezone)
    : null

  return (
    <section className="overflow-hidden rounded-3xl border border-border bg-card">
      {branch?.bannerUrl && (
        <div
          role="img"
          aria-label={name + " banner"}
          className="h-36 bg-muted bg-cover bg-center sm:h-52"
          style={{ backgroundImage: "url(" + branch.bannerUrl + ")" }}
        />
      )}
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="flex min-w-0 items-start gap-3">
          {branch?.logoUrl && (
            <div
              role="img"
              aria-label={name + " logo"}
              className="size-12 shrink-0 rounded-full border border-border bg-muted bg-cover bg-center"
              style={{ backgroundImage: "url(" + branch.logoUrl + ")" }}
            />
          )}
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight">{name}</h1>
            {branch?.description && (
              <p className="mt-1 text-sm text-muted-foreground">{branch.description}</p>
            )}
          </div>
        </div>
        {branch && (
          <Badge
            variant={branch.status.isOpen ? "default" : "secondary"}
            className="shrink-0 rounded-lg"
          >
            {branch.status.isOpen ? "Open now" : "Closed"}
          </Badge>
        )}
      </div>

      {branch && (
        <div className="grid gap-2 border-t border-border p-4 text-xs text-muted-foreground sm:grid-cols-2">
          <p>
            <span className="font-medium text-foreground">Hours</span> ·{" "}
            {branch.status.today
              ? branch.status.today.open + "–" + branch.status.today.close
              : "Closed today"}
            {!branch.status.isOpen && nextOpen ? " · Opens " + nextOpen : ""}
          </p>
          {branch.address && (
            <p>
              <span className="font-medium text-foreground">Address</span> ·{" "}
              <a
                className="hover:underline"
                href={mapsHref(branch.address)}
                target="_blank"
                rel="noreferrer"
              >
                {branch.address}
              </a>
            </p>
          )}
          {branch.phone && (
            <p>
              <span className="font-medium text-foreground">Phone</span> ·{" "}
              <a className="hover:underline" href={"tel:" + branch.phone.replace(/\s+/g, "")}>
                {branch.phone}
              </a>
            </p>
          )}
          {branch.email && (
            <p>
              <span className="font-medium text-foreground">Email</span> ·{" "}
              <a className="hover:underline" href={"mailto:" + branch.email}>
                {branch.email}
              </a>
            </p>
          )}
          {socials.length > 0 && (
            <p className="sm:col-span-2">
              <span className="font-medium text-foreground">Follow</span> ·{" "}
              {socials.map((social, index) => (
                <React.Fragment key={social.key}>
                  {index > 0 && " · "}
                  <a
                    className="hover:underline"
                    href={social.href}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {social.label}
                  </a>
                </React.Fragment>
              ))}
            </p>
          )}
          <p className="sm:col-span-2">
            <span className="font-medium text-foreground">Fulfilment</span> · Dine-in and
            takeaway
          </p>
        </div>
      )}
    </section>
  )
}

function MenuCard({
  item,
  currency,
  onAdd,
}: {
  item: GuestMenuItem
  currency: string
  onAdd: () => void
}) {
  return (
    <article className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4">
      <div>
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-sm font-semibold">{item.name}</h2>
          <span className="shrink-0 text-sm font-medium tabular-nums">
            {formatMoney(item.priceMinor, currency)}
          </span>
        </div>
        {item.description && (
          <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          <Badge variant="secondary" className="text-[10px]">
            {item.station}
          </Badge>
          {item.featured && (
            <Badge variant="outline" className="text-[10px]">
              Featured
            </Badge>
          )}
          {!item.available && (
            <Badge variant="outline" className="text-[10px] text-destructive">
              Unavailable
            </Badge>
          )}
        </div>
        <Button
          size="sm"
          className="h-8 rounded-lg"
          disabled={!item.available}
          onClick={onAdd}
        >
          Add
        </Button>
      </div>
    </article>
  )
}
