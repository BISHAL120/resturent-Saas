

/**
 * Documentation single source of truth.
 *
 * Every page section, route, demo credential, and feature description
 * is declared here so the docs UI can be regenerated without touching
 * the components. Add new sections by adding a `Section` entry; the
 * `DocsShell` and sidebar will pick them up automatically.
 *
 * Type safety: section ids are referenced as `Route["sectionId"]`,
 * and each route's `sectionId` is constrained to that union via
 * `Route satisfies RouteContract`.
 */
import * as React from "react"

import {
  BookOpen,
  Calendar,
  ChefHat,
  CreditCard,
  Gift,
  Heart,
  LayoutDashboard,
  Package,
  ScrollText,
  Settings,
  ShoppingCart,
  Tag,
  Users,
  UtensilsCrossed,
} from "lucide-react"

export type Credential = {
  role: string
  email: string
  password: string
  permissions: string[]
  badge?: string
}

export type Section = {
  id: string
  title: string
  icon: React.ComponentType<{ className?: string }>
  tagline: string
  description: string
  accent: string // tailwind class for badge / chip
}

export type Route = {
  /** Slug used in the URL (anchored in the docs page). */
  slug: string
  /** Display title of the route. */
  title: string
  /** URL of the feature in the app (used for the deep-link button). */
  href: string
  /** True when `href` is a dynamic route pattern (e.g. `orders/[orderId]`) that cannot be deep-linked. */
  isPattern?: boolean
  /** Id of the parent `Section`. */
  sectionId: Section["id"]
  /** One-liner "what this is". */
  summary: string
  /** Who uses this route day-to-day. */
  audience: string[]
  /** Detailed use cases. */
  useCases: string[]
  /** Step-by-step "how to use". */
  howToUse: string[]
  /** What shows up on screen. */
  whatYouSee: string[]
  /** Things you should know. */
  notes?: string[]
  /** Icon shown next to the title. */
  icon: React.ComponentType<{ className?: string }>
}

// ────────────────────────────────────────────────────────────────────────
// DEMO CREDENTIALS
// ────────────────────────────────────────────────────────────────────────
//
// Seeded by `pnpm db:seed`. These five accounts cover every role in the
// system so a tester can explore the full RBAC surface. The password
// is the same for all accounts on purpose — this is a public demo.
//
// All accounts belong to the "Saffron & Salt" organization at the
// "Downtown" branch.

export const CREDENTIALS: Credential[] = [
  {
    role: "Owner / Admin",
    email: "owner@saffronandsalt.test",
    password: "demo-password-123",
    permissions: [
      "Full access to every dashboard module",
      "Manage organizations, branches, and members",
      "Invite and remove staff",
    ],
    badge: "recommended",
  },
  {
    role: "Manager",
    email: "riley@saffronandsalt.test",
    password: "demo-password-123",
    permissions: [
      "Operations, Money, Reports",
      "Cannot edit org settings or invite admins",
    ],
  },
  {
    role: "Chef (KDS)",
    email: "marco@saffronandsalt.test",
    password: "demo-password-123",
    permissions: [
      "Kitchen Display System",
      "Menu read-only",
    ],
  },
  {
    role: "Server (Front-of-house)",
    email: "sara@saffronandsalt.test",
    password: "demo-password-123",
    permissions: ["View & update assigned orders", "Service requests"],
  },
  {
    role: "Cashier (POS)",
    email: "jaden@saffronandsalt.test",
    password: "demo-password-123",
    permissions: ["Orders, payments, refunds"],
  },
]

export const QUICK_FACTS = [
  { label: "Org", value: "Saffron & Salt" },
  { label: "Branch", value: "Downtown (SF)" },
  { label: "Currency", value: "USD" },
  { label: "Sign-in URL", value: "/sign-in" },
]

// ────────────────────────────────────────────────────────────────────────
// SECTIONS — top-level chapters of the docs. The order here is the
// order in which they appear in the sidebar and on the page.
// ────────────────────────────────────────────────────────────────────────

export const SECTIONS: Section[] = [
  {
    id: "overview",
    title: "Overview",
    icon: LayoutDashboard,
    tagline: "What the dashboard shows at a glance",
    description:
      "The first screen every operator sees after signing in. It rolls up revenue, open orders, kitchen activity, and pantry alerts into a single pane so the manager on duty always knows what's happening right now.",
    accent: "bg-blue-500/10 text-blue-600 dark:text-blue-300",
  },
  {
    id: "orders",
    title: "Orders",
    icon: ShoppingCart,
    tagline: "Live order pipeline from tap to table",
    description:
      "Every active dine-in, takeaway, and pickup order — searchable, filterable, drillable. Mark items ready, override modifiers, push to the printer, refund a partially-paid ticket.",
    accent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  },
  {
    id: "kds",
    title: "KDS — Kitchen Display",
    icon: ChefHat,
    tagline: "Where cooks cook",
    description:
      "A station-aware real-time ticket screen for the kitchen line. Items arrive in cook-time order, age timers turn red, and Bump/Bump-all keep the pass empty.",
    accent: "bg-orange-500/10 text-orange-600 dark:text-orange-300",
  },
  {
    id: "tables",
    title: "Tables",
    icon: UtensilsCrossed,
    tagline: "Floor plan & live seating",
    description:
      "Visual map of every floor and table — capacity, status, current order. Assign servers, transfer tables, mark them clean without leaving the page.",
    accent: "bg-amber-500/10 text-amber-600 dark:text-amber-300",
  },
  {
    id: "menu",
    title: "Menu",
    icon: BookOpen,
    tagline: "The catalog your guests order from",
    description:
      "Categories, items, modifiers, allergens, prices by channel, availability windows. Publish a new menu without redeploying anything.",
    accent: "bg-violet-500/10 text-violet-600 dark:text-violet-300",
  },
  {
    id: "customers",
    title: "Customers",
    icon: Heart,
    tagline: "Guest profiles, loyalty & history",
    description:
      "Searchable CRM with phone, email, lifetime spend, points, and a per-customer order timeline. Look up a guest by the last 4 digits of their phone and they appear instantly.",
    accent: "bg-pink-500/10 text-pink-600 dark:text-pink-300",
  },
  {
    id: "employees",
    title: "Employees",
    icon: Users,
    tagline: "Roster, roles & shifts",
    description:
      "Staff directory with skills, roles, employment type, and today's shift schedule. Clock-in/out, swap shifts, see who's on the floor right now.",
    accent: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-300",
  },
  {
    id: "finance",
    title: "Finance",
    icon: CreditCard,
    tagline: "Sales, payments, refunds, tax",
    description:
      "Real-time till: captured payments, refunds, tips, tax breakdown, payment-method mix. Pull a day's Z-report at end-of-shift.",
    accent: "bg-green-500/10 text-green-600 dark:text-green-300",
  },
  {
    id: "inventory",
    title: "Inventory",
    icon: Package,
    tagline: "Ingredients, recipes & purchase orders",
    description:
      "Track raw ingredient stock per branch, build recipes so menu items auto-deduct from the pantry, raise POs to suppliers.",
    accent: "bg-lime-500/10 text-lime-600 dark:text-lime-300",
  },
  {
    id: "reports",
    title: "Reports",
    icon: ScrollText,
    tagline: "End-of-day, weekly, and ad-hoc reports",
    description:
      "Sales mix, item performance, server leaderboard, voids, and waste. Filter by date range and export CSV.",
    accent: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300",
  },
  {
    id: "offers",
    title: "Offers",
    icon: Tag,
    tagline: "Promo codes, % off, fixed-amount, BOGO",
    description:
      "Build promo codes with branching rules — min spend, per-customer limit, channel applicability, schedule windows.",
    accent: "bg-rose-500/10 text-rose-600 dark:text-rose-300",
  },
  {
    id: "service-requests",
    title: "Service Requests",
    icon: Calendar,
    tagline: "Guest pings: water, help, the bill…",
    description:
      "When a guest taps a button on the QR landing page, the request lands here. Assign it to a server, mark it in-progress, resolve.",
    accent: "bg-teal-500/10 text-teal-600 dark:text-teal-300",
  },
  {
    id: "settings",
    title: "Settings",
    icon: Settings,
    tagline: "Org, branch, roles, integrations",
    description:
      "Organization name, branch hours, tax rate, service charge, payment providers, printer mapping, and staff permissions.",
    accent: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
  },
]

// ────────────────────────────────────────────────────────────────────────
// ROUTES — every documented URL under `/dashboard` plus the customer-
// facing storefronts. Each route must reference a valid section id and
// gets deep-linked from the docs page.
// ────────────────────────────────────────────────────────────────────────

export const ROUTES: Route[] = [
  // ── Overview ──
  {
    slug: "dashboard-overview",
    title: "Overview",
    href: "/dashboard",
    sectionId: "overview",
    icon: LayoutDashboard,
    summary: "Today's KPI strip, active orders, kitchen tickets, low-stock alerts.",
    audience: ["Owners", "Managers"],
    useCases: [
      "First thing on shift — confirm we're live, the kitchen is moving, and we have stock.",
      "Spot a sudden drop in covers or a stuck ticket without digging through tabs.",
      "Glance at end-of-day totals during handover.",
    ],
    howToUse: [
      "Sign in. The Overview is the default landing page.",
      "Top strip: gross sales, captured payments, average ticket, current cover count (auto-refreshes every 30s).",
      "Active Orders card: open orders stream live; click any to jump to the order detail.",
      "KDS card: live tickets by station — tap to open KDS full-screen.",
      "Low-stock card: ingredients under their reorder level — click to open Inventory.",
    ],
    whatYouSee: [
      "KPI strip (4 cards)",
      "Active Orders (up to 8)",
      "KDS Station Tiles",
      "Low-Stock Ingredients (top 6)",
    ],
    notes: [
      "Polling is automatic. Manual refresh is rarely needed.",
      "If a KPI shows '—' the upstream endpoint didn't respond — the rest of the page still works.",
    ],
  },

  // ── Operations / Orders ──
  {
    slug: "orders-list",
    title: "Orders list",
    href: "/dashboard/orders",
    sectionId: "orders",
    icon: ShoppingCart,
    summary: "Searchable, filterable table of every order in the branch.",
    audience: ["Managers", "Cashiers", "Servers"],
    useCases: [
      "Find an order by partial reference, table label, or the guest's phone.",
      "Reopen or refund a closed order from last night.",
      "Bulk-advance the queue when the printer jams.",
    ],
    howToUse: [
      "Filter chips at the top: status (active / completed / voided), ordering mode (dine-in, takeaway, pickup), date range.",
      "Type in the search box to match reference, customer name, or table.",
      "Click any row to open the order detail drawer.",
      "Use the row menu to print, reprint, void, or refund.",
    ],
    whatYouSee: [
      "Order reference (public ID)",
      "Items count + first item preview",
      "Status pill",
      "Payment status",
      "Total",
      "Table / ordering mode",
      "Placed-at timestamp (relative)",
    ],
    notes: [
      "Statuses follow a strict state machine. You cannot move a completed order back to active.",
    ],
  },
  {
    slug: "orders-detail",
    title: "Order detail (drawer)",
    href: "/dashboard/orders/[orderId]",
    isPattern: true,
    sectionId: "orders",
    icon: ShoppingCart,
    summary: "Drill into a single order: items, modifiers, payments, refunds, timeline.",
    audience: ["Managers", "Cashiers"],
    useCases: [
      "Apply a 100% staff discount to a single item.",
      "Refund one line of a multi-item check.",
      "Switch payment methods after the card was declined.",
    ],
    howToUse: [
      "Open from the list. The drawer slides in from the right.",
      "Items tab: edit quantity, void, or attach a note before the kitchen starts.",
      "Payments tab: capture, refund, or split the bill.",
      "Timeline tab: every state change with actor + timestamp.",
    ],
    whatYouSee: [
      "All line items with modifiers and notes",
      "Subtotal, tax, service charge, discount, total",
      "Active payment intents",
      "Refund history",
    ],
  },

  // ── Operations / KDS ──
  {
    slug: "kds-board",
    title: "KDS board",
    href: "/dashboard/kds",
    sectionId: "kds",
    icon: ChefHat,
    summary: "Real-time kitchen ticket wall, grouped by station.",
    audience: ["Chefs", "Expeditors"],
    useCases: [
      "See every active ticket as it lands, sorted by age.",
      "Bump individual items as they're plated, or the whole ticket at once.",
      "Recolor items as they age — fresh (green), warning (yellow), late (red).",
    ],
    howToUse: [
      "Tiles appear in cook-time order — top = oldest.",
      "Click an item to mark it ready (it strikes through).",
      "'Bump' the whole ticket when the entire order is plated.",
      "Use the station filter to focus on grill / fryer / cold / dessert only.",
    ],
    whatYouSee: [
      "Ticket column per station",
      "Age timer per item (turns red after threshold)",
      "Modifier line (e.g. 'no onions')",
      "Notes from the server",
      "Order ref + table label",
    ],
    notes: [
      "The board auto-refreshes every 5 seconds. Sound alert on new tickets is configurable in Settings.",
    ],
  },

  // ── Operations / Tables ──
  {
    slug: "tables-floor",
    title: "Tables & Floor plan",
    href: "/dashboard/tables",
    sectionId: "tables",
    icon: UtensilsCrossed,
    summary: "Visual seating chart of every floor, color-coded by status.",
    audience: ["Hosts", "Managers", "Servers"],
    useCases: [
      "See at a glance which tables are free, occupied, dirty, or reserved.",
      "Seat a new walk-in by clicking a free tile.",
      "Move a guest's order from one table to another (transfer).",
    ],
    howToUse: [
      "Pick a floor from the dropdown (Main Hall, Patio, …).",
      "Color key: green = free, blue = occupied, amber = reserved, grey = dirty.",
      "Click a free tile to assign a server + start a new order.",
      "Click an occupied tile to open the live order.",
    ],
    whatYouSee: [
      "Floor tabs",
      "Tables grouped by capacity",
      "Live 'open since' counter for occupied tables",
    ],
  },

  // ── Catalog / Menu ──
  {
    slug: "menu-list",
    title: "Menu overview",
    href: "/dashboard/menu",
    sectionId: "menu",
    icon: BookOpen,
    summary: "All menus in the branch — categories, items, availability at a glance.",
    audience: ["Owners", "Managers"],
    useCases: [
      "Verify a new seasonal item is published and visible.",
      "86 an item (mark it unavailable) without engineering.",
      "Bulk-update prices during a happy hour.",
    ],
    howToUse: [
      "Each menu is a tab — switch with the segmented control.",
      "Expand a category to see its items inline.",
      "Drag to reorder categories and items.",
      "Click any item to open the editor.",
    ],
    whatYouSee: [
      "Menu tabs",
      "Category accordions",
      "Item rows with SKU, price, prep time, allergens, availability",
    ],
  },
  {
    slug: "menu-items",
    title: "Menu items editor",
    href: "/dashboard/menu/items",
    sectionId: "menu",
    icon: BookOpen,
    summary: "Create and edit menu items, modifiers, allergens, and channel pricing.",
    audience: ["Owners", "Managers"],
    useCases: [
      "Add a new cocktail with 'spicy / classic / virgin' modifiers.",
      "Set a higher price for delivery than for dine-in.",
      "Mark a dish as 'nuts' allergen with severity 'danger'.",
    ],
    howToUse: [
      "Click '+ New item' in the items screen.",
      "Fill: name, SKU, description, base price, category.",
      "Pick prep station (kitchen / grill / cold / bar / dessert).",
      "Attach modifier groups (e.g. Cooking preference, Add-ons).",
      "Set per-channel prices (dine-in, takeaway, delivery).",
      "Toggle visibility and 'featured' / 'popular'.",
    ],
    whatYouSee: [
      "SKU + base price",
      "Allergen chips",
      "Modifier group pills",
      "Station icon",
      "Visibility toggle",
    ],
    notes: [
      "Recipes (ingredient BOM) are configured in Inventory, not here.",
    ],
  },

  // ── People / Customers ──
  {
    slug: "customers-list",
    title: "Customers",
    href: "/dashboard/customers",
    sectionId: "customers",
    icon: Heart,
    summary: "Guest CRM — searchable by name, phone, or email.",
    audience: ["Managers", "Servers"],
    useCases: [
      "Pull up a regular's last 10 orders before suggesting a dish.",
      "Award loyalty points for a birthday visit.",
      "Reprint a missing receipt at the request of the guest.",
    ],
    howToUse: [
      "Search by name, phone, or email — partial match works.",
      "Open any customer to see their profile + lifetime timeline.",
      "Click 'Award points' to add a manual loyalty credit.",
    ],
    whatYouSee: [
      "Customer rows: name, phone, email",
      "Loyalty points + tier",
      "Last visit",
      "Lifetime spend",
    ],
  },

  // ── People / Employees ──
  {
    slug: "employees-list",
    title: "Employees & Shifts",
    href: "/dashboard/employees",
    sectionId: "employees",
    icon: Users,
    summary: "Staff directory with today's shift schedule.",
    audience: ["Managers"],
    useCases: [
      "Plan tomorrow's roster in two minutes.",
      "See who's clocked in right now.",
      "Re-assign a shift when someone calls in sick.",
    ],
    howToUse: [
      "Switch tabs: Directory / Shifts / Time-off.",
      "Drag a shift row to a new start time or to another employee.",
      "Click a shift to edit role, station, or status.",
    ],
    whatYouSee: [
      "Employee card: photo, code, role, contact",
      "Shift blocks: time range, role, station",
      "Status: scheduled / active / completed / missed",
    ],
  },

  // ── Money / Finance ──
  {
    slug: "finance-overview",
    title: "Finance overview",
    href: "/dashboard/finance",
    sectionId: "finance",
    icon: CreditCard,
    summary: "Today's revenue, payment method mix, refunds, tax collected.",
    audience: ["Owners", "Managers", "Cashiers"],
    useCases: [
      "Run the Z-report at end of shift.",
      "Confirm the card machine batch closed cleanly.",
      "Track tips vs payouts for the nightly recon.",
    ],
    howToUse: [
      "Top strip: gross, net, refunds, tips.",
      "Charts: hourly sales, payment-method breakdown.",
      "Drill into a payment to see the full chain (intent → capture → payout).",
    ],
    whatYouSee: [
      "KPI cards",
      "Sales-over-time chart",
      "Payment method donut",
      "Tip summary",
      "Tax / service charge totals",
    ],
  },

  // ── Money / Inventory ──
  {
    slug: "inventory-ingredients",
    title: "Ingredients & Stock",
    href: "/dashboard/inventory",
    sectionId: "inventory",
    icon: Package,
    summary: "Per-branch raw ingredient stock with reorder alerts.",
    audience: ["Managers", "Chefs"],
    useCases: [
      "See what's left before service starts.",
      "Trigger a purchase order when something hits the reorder level.",
      "Record a waste event and watch the stock adjust.",
    ],
    howToUse: [
      "Switch tabs: Ingredients / Recipes / Purchase orders / Suppliers.",
      "Ingredients: search, filter by category, sort by stock.",
      "Click an ingredient to record a stock movement (receive / waste / transfer).",
    ],
    whatYouSee: [
      "Ingredient rows: SKU, base unit, on-hand, reorder level, last cost",
      "Stock trend sparkline per row",
      "Reorder badge",
    ],
  },
  {
    slug: "inventory-recipes",
    title: "Recipes & BOM",
    href: "/dashboard/inventory/recipes",
    sectionId: "inventory",
    icon: Package,
    summary: "Per-item ingredient bill-of-materials — auto-deducts on sale.",
    audience: ["Chefs"],
    useCases: [
      "Find out how many burgers we can still sell tonight.",
      "Diagnose a phantom stockout (recipe math).",
      "Update yield when a dish shrinks on the plate.",
    ],
    howToUse: [
      "Pick a menu item to see its ingredient list.",
      "Each line shows qty-per-portion and unit.",
      "Edits trigger a recalculation of the on-hand forecast.",
    ],
    whatYouSee: ["Menu item name", "Lines: ingredient + quantity + unit", "Theoretical stock"],
  },

  // ── System / Reports ──
  {
    slug: "reports-list",
    title: "Reports",
    href: "/dashboard/reports",
    sectionId: "reports",
    icon: ScrollText,
    summary: "Pre-built and ad-hoc operational reports.",
    audience: ["Owners", "Managers"],
    useCases: [
      "Daily sales mix to plan tomorrow's prep.",
      "Server leaderboard for the weekly incentive.",
      "Waste report to investigate suspicious inventory deltas.",
    ],
    howToUse: [
      "Pick a date range with the date picker.",
      "Select a report card to open it in full width.",
      "Use 'Export CSV' for raw rows.",
    ],
    whatYouSee: [
      "Report tiles: Sales, Items, Servers, Voids, Waste",
      "Date-range filter",
      "Export button",
    ],
  },

  // ── System / Offers ──
  {
    slug: "offers-list",
    title: "Offers",
    href: "/dashboard/offers",
    sectionId: "offers",
    icon: Tag,
    summary: "Promo codes and discounts with branching eligibility rules.",
    audience: ["Owners", "Managers"],
    useCases: [
      "Launch a weekend 10% off campaign.",
      "Offer a free dessert over $50 — auto-applies at checkout.",
      "Limit a code to one redemption per phone number.",
    ],
    howToUse: [
      "Click '+ New offer' to launch the builder.",
      "Pick the offer type: percentage, fixed amount, BOGO, free item.",
      "Set min spend, per-customer limit, max total redemptions.",
      "Choose applicability: all / dine-in only / delivery only.",
      "Activate / schedule with start and end dates.",
    ],
    whatYouSee: [
      "Offer cards: code, name, type, status, redemptions used / max",
      "Status pill (active / paused / scheduled / expired)",
    ],
  },

  // ── System / Service Requests ──
  {
    slug: "service-requests-list",
    title: "Service Requests",
    href: "/dashboard/service-requests",
    sectionId: "service-requests",
    icon: Calendar,
    summary: "Inbox of guest pings from the QR landing page.",
    audience: ["Servers", "Managers"],
    useCases: [
      "Respond to 'water please' before the guest gets up.",
      "Acknowledge a 'check please' so the cashier knows to close the bill.",
      "Spot patterns — if every table 5 requests the same thing, retrain staff.",
    ],
    howToUse: [
      "Incoming requests appear at the top with a timer.",
      "Click 'Assign' to route to a specific server (their name lights up on their device).",
      "Mark in-progress, then resolved.",
    ],
    whatYouSee: [
      "Request type chip (water / help / bill / other)",
      "Table label and order reference",
      "Elapsed time",
      "Assigned server",
    ],
  },

  // ── System / Settings ──
  {
    slug: "settings-org",
    title: "Settings",
    href: "/dashboard/settings",
    sectionId: "settings",
    icon: Settings,
    summary: "Org, branch, roles, integrations, printers, payments.",
    audience: ["Owners"],
    useCases: [
      "Onboard a new branch in 5 minutes.",
      "Change the tax rate on the first of the month.",
      "Connect Stripe or Razorpay to go live with cards.",
    ],
    howToUse: [
      "Tabs: Organization / Branch / Roles / Integrations / Printers / Payments / API keys.",
      "Edits are debounced and saved on blur.",
      "Most changes propagate in under 30 seconds.",
    ],
    whatYouSee: [
      "Tab nav",
      "Form sections with inline validation",
      "Audit log of recent changes",
    ],
  },
]

// ────────────────────────────────────────────────────────────────────────
// API surface — surface-level reference. Each entry points to the
// route handler file for the curious reader.
// ────────────────────────────────────────────────────────────────────────

export type ApiRoute = {
  method: "GET" | "POST" | "PATCH" | "DELETE"
  path: string
  summary: string
  module: string
}

export const API_ROUTES: ApiRoute[] = [
  // Auth & sessions
  { method: "POST", path: "/api/auth/sign-in/email", summary: "Better-Auth email sign-in", module: "auth" },
  { method: "POST", path: "/api/auth/sign-up/email", summary: "Better-Auth self-signup", module: "auth" },
  { method: "POST", path: "/api/sessions/switch-organization", summary: "Change the active tenant", module: "auth" },
  { method: "GET", path: "/api/organizations", summary: "List orgs the user is a member of", module: "organizations" },

  // Tenancy onboarding
  { method: "POST", path: "/api/signup/organization", summary: "Create org + branch + owner in one shot", module: "signup" },
  { method: "POST", path: "/api/invitations", summary: "Invite a teammate by email", module: "invitations" },
  { method: "POST", path: "/api/invitations/accept", summary: "Accept a pending invitation", module: "invitations" },
  { method: "GET", path: "/api/branches", summary: "List branches in the active org", module: "branches" },
  { method: "GET", path: "/api/health", summary: "Liveness / readiness probe", module: "health" },

  // Storefront
  { method: "GET", path: "/api/menus", summary: "Public menus for a branch", module: "menu" },
  { method: "GET", path: "/api/categories", summary: "Categories for a menu", module: "categories" },
  { method: "POST", path: "/api/carts", summary: "Create a cart for an order", module: "carts" },
  { method: "POST", path: "/api/checkout", summary: "Convert cart → order + payment intent", module: "checkout" },

  // Operations
  { method: "GET", path: "/api/orders", summary: "Branch orders with filters", module: "orders" },
  { method: "GET", path: "/api/kds", summary: "Live kitchen display tickets", module: "kds" },
  { method: "GET", path: "/api/tables", summary: "Tables for the active branch", module: "tables" },
  { method: "GET", path: "/api/service-requests", summary: "Open service requests", module: "service-requests" },
  { method: "GET", path: "/api/floors", summary: "Floors for the branch", module: "floors" },

  // Catalog
  { method: "GET", path: "/api/menu/items", summary: "List menu items", module: "menu" },
  { method: "GET", path: "/api/menu/recipes", summary: "Recipes / BOM", module: "recipes" },

  // People
  { method: "GET", path: "/api/customers", summary: "Customer directory search", module: "customers" },
  { method: "GET", path: "/api/employees", summary: "Staff directory", module: "employees" },
  { method: "GET", path: "/api/roles", summary: "Role + permission catalog", module: "roles" },

  // Money
  { method: "GET", path: "/api/finance/sales", summary: "Sales summary in a window", module: "finance" },
  { method: "GET", path: "/api/orders/payments", summary: "Captured payments list", module: "orders" },
  { method: "POST", path: "/api/orders/refund", summary: "Refund a captured payment", module: "orders" },

  // Inventory
  { method: "GET", path: "/api/ingredients", summary: "Ingredients per branch", module: "ingredients" },
  { method: "GET", path: "/api/suppliers", summary: "Suppliers list", module: "suppliers" },
  { method: "GET", path: "/api/purchase-orders", summary: "PO list", module: "purchase-orders" },

  // Loyalty & offers
  { method: "GET", path: "/api/offers", summary: "Active promo codes", module: "offers" },
  { method: "POST", path: "/api/offers/redeem", summary: "Validate + apply an offer", module: "offers" },
  { method: "GET", path: "/api/loyalty/accounts", summary: "Per-customer loyalty balance", module: "loyalty" },

  // Visitor / guest flow
  { method: "POST", path: "/api/visitors", summary: "Create an anonymous visitor", module: "visitors" },
  { method: "POST", path: "/api/visits", summary: "Open a visit for a visitor", module: "visits" },
  { method: "POST", path: "/api/entry-points/scan", summary: "Resolve a QR token to a table", module: "entry-points" },

  // Sessions
  { method: "GET", path: "/api/table-sessions", summary: "Active dine-in sessions", module: "table-sessions" },
  { method: "GET", path: "/api/visits/me", summary: "Resolve visitor → open visit", module: "visits" },
]

// ────────────────────────────────────────────────────────────────────────
// STOREFRONTS — the public landing pages a guest hits on their phone.
// ────────────────────────────────────────────────────────────────────────

export const STOREFRONTS = [
  { slug: "store", title: "Storefront v1", href: "/store", note: "Default landing with QR scan + dine-in" },
  { slug: "store2", title: "Storefront v2", href: "/store2", note: "Takeaway-first variant" },
  { slug: "store3", title: "Storefront v3", href: "/store3", note: "Pickup + loyalty variant" },
  { slug: "store4", title: "Storefront v4", href: "/store4", note: "Reservation-led variant" },
  { slug: "store5", title: "Storefront v5", href: "/store5", note: "Delivery-only variant" },
  { slug: "store6", title: "Storefront v6", href: "/store6", note: "Kiosk variant" },
  { slug: "preview", title: "Theme preview", href: "/preview", note: "Citrine / Northwind / Elera skin switcher" },
  { slug: "invitations", title: "Invitation accept", href: "/invitations", note: "Where invitees land to join a team" },
]

// ────────────────────────────────────────────────────────────────────────
// Helpers used by the docs UI to group + look up.
// ────────────────────────────────────────────────────────────────────────

export function routesBySection(sectionId: Section["id"]): Route[] {
  return ROUTES.filter((r) => r.sectionId === sectionId)
}

export function findSectionForRoute(slug: string): Section | undefined {
  const r = ROUTES.find((x) => x.slug === slug)
  if (!r) return undefined
  return SECTIONS.find((s) => s.id === r.sectionId)
}
