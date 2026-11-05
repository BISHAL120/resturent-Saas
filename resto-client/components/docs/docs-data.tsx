/**
 * Documentation single source of truth.
 *
 * The docs portal describes the current application: the guest
 * storefront, the four role dashboards and the versioned API. Route
 * links point at the demo tenant so the "Open" buttons work from the
 * apex `/docs` page.
 */
import * as React from "react"

import {
  Activity,
  BarChart3,
  BellRing,
  BookOpen,
  ChefHat,
  ClipboardList,
  CreditCard,
  Heart,
  KeyRound,
  LayoutDashboard,
  MapPin,
  Package,
  Receipt,
  ScrollText,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Store,
  Tag,
  UserPlus,
  Users,
  UtensilsCrossed,
} from "lucide-react"

import { tenantHost, tenantUrl } from "@/lib/tenant/domain"

const DEMO_SLUG = "saffron-salt"
const demo = (path: string) => tenantUrl(DEMO_SLUG, path)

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
  accent: string
}

export type Route = {
  slug: string
  title: string
  href: string
  isPattern?: boolean
  sectionId: Section["id"]
  summary: string
  audience: string[]
  useCases: string[]
  howToUse: string[]
  whatYouSee: string[]
  notes?: string[]
  icon: React.ComponentType<{ className?: string }>
}

// ────────────────────────────────────────────────────────────────────────
// DEMO CREDENTIALS
// ────────────────────────────────────────────────────────────────────────

export const CREDENTIALS: Credential[] = [
  {
    role: "Admin",
    email: "admin@saffronandsalt.test",
    password: "demo-password-123",
    permissions: [
      "Full access to every dashboard and module",
      "Manage members, roles, invitations and billing",
      "Superuser access to Manager, Waiter and Kitchen panels",
    ],
    badge: "recommended",
  },
  {
    role: "Manager",
    email: "manager@saffronandsalt.test",
    password: "demo-password-123",
    permissions: [
      "Live orders, floor, payments and guest calls",
      "Menu availability and service controls",
      "Activity log; no identity or billing access",
    ],
  },
  {
    role: "Waiter",
    email: "waiter@saffronandsalt.test",
    password: "demo-password-123",
    permissions: [
      "Seat guests and open table sessions",
      "Send orders, serve ready items and take payment",
      "Guest-call queue",
    ],
  },
  {
    role: "Kitchen",
    email: "kitchen@saffronandsalt.test",
    password: "demo-password-123",
    permissions: [
      "Kitchen display grouped by station",
      "Start preparing and mark items ready",
      "No floor, payment or admin access",
    ],
  },
]

export const QUICK_FACTS = [
  { label: "Org", value: "Saffron & Salt" },
  { label: "Demo tenant", value: tenantHost(DEMO_SLUG) },
  { label: "Plan", value: "Growth · 14-day trial" },
  { label: "Sign-in", value: "/sign-in" },
]

// ────────────────────────────────────────────────────────────────────────
// SECTIONS
// ────────────────────────────────────────────────────────────────────────

export const SECTIONS: Section[] = [
  {
    id: "guest",
    title: "Guest storefront",
    icon: Store,
    tagline: "Order from the table or for takeaway",
    description:
      "The tenant host is the guest-facing app: a live menu, an offer strip, a persistent cart, server-priced checkout, order tracking and one-tap service calls.",
    accent: "bg-amber-500/10 text-amber-600 dark:text-amber-300",
  },
  {
    id: "admin",
    title: "Admin",
    icon: LayoutDashboard,
    tagline: "Ownership, catalog, people and money",
    description:
      "The Admin panel is the full control surface: live overview, orders, KDS monitor, floor records, menu, staff roles, customers, employees, inventory, finance, reports, offers and billing settings.",
    accent: "bg-violet-500/10 text-violet-600 dark:text-violet-300",
  },
  {
    id: "manager",
    title: "Manager",
    icon: ClipboardList,
    tagline: "Run the shift in real time",
    description:
      "Managers accept and cancel orders, clear tables, toggle availability, pause ordering, watch payments and work the guest-call queue. Every mutation is audited.",
    accent: "bg-blue-500/10 text-blue-600 dark:text-blue-300",
  },
  {
    id: "waiter",
    title: "Waiter",
    icon: UtensilsCrossed,
    tagline: "Floor service and table workspaces",
    description:
      "Waiters seat guests, send orders, serve ready items, capture full or partial payments and clear tables. The table workspace is the main service screen.",
    accent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  },
  {
    id: "kitchen",
    title: "Kitchen",
    icon: ChefHat,
    tagline: "A station-aware KDS",
    description:
      "Accepted and preparing orders appear as station-grouped tickets, oldest first, with live age timers. Cooks move items from pending → preparing → ready.",
    accent: "bg-orange-500/10 text-orange-600 dark:text-orange-300",
  },
  {
    id: "platform",
    title: "Access & tenancy",
    icon: ShieldCheck,
    tagline: "Workspaces, roles and subscription gates",
    description:
      "Each workspace lives on its own subdomain. Better Auth sessions are host-scoped; roles gate every panel and API; lapsed subscriptions and suspended workspaces are blocked.",
    accent: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
  },
]

// ────────────────────────────────────────────────────────────────────────
// ROUTES
// ────────────────────────────────────────────────────────────────────────

export const ROUTES: Route[] = [
  // ── Guest storefront ───────────────────────────────────────────────
  {
    slug: "guest-menu",
    title: "Guest menu",
    href: demo("/"),
    sectionId: "guest",
    icon: Store,
    summary: "Live menu, offers and a persistent cart for the tenant host.",
    audience: ["Guests"],
    useCases: [
      "Browse the menu from a table QR code or a takeaway link.",
      "See sold-out items disappear without a manual refresh.",
    ],
    howToUse: [
      "Open the tenant host (for example saffron-salt.localhost:3000).",
      "Pick a category tab, then add a dish with the Add button.",
      "Follow the cart badge or the sticky subtotal to checkout.",
    ],
    whatYouSee: [
      "Restaurant name and brand colour",
      "Category tabs and item cards with station badges",
      "Cart badge and running subtotal",
    ],
  },
  {
    slug: "guest-cart",
    title: "Cart and quote",
    href: demo("/cart"),
    sectionId: "guest",
    icon: ShoppingCart,
    summary: "Quantities, offer code and a server-calculated quote.",
    audience: ["Guests"],
    useCases: [
      "Change quantities or remove a line before paying.",
      "Apply a promo code and see the discount before checkout.",
    ],
    howToUse: [
      "Add an item from the menu and open the cart.",
      "Use − / + to adjust quantities; the quote refreshes.",
      "Enter an offer code and press Apply.",
    ],
    whatYouSee: [
      "Line items with unit prices",
      "Subtotal, discount, tax, service and total",
      "Offer input and validation message",
    ],
    notes: [
      "Prices come from the server at quote time, never from the client.",
    ],
  },
  {
    slug: "guest-checkout",
    title: "Checkout",
    href: demo("/checkout"),
    sectionId: "guest",
    icon: CreditCard,
    summary: "Place a takeaway order or a dine-in order tied to a table.",
    audience: ["Guests"],
    useCases: [
      "Order for pickup without a table.",
      "Scan a table QR and attach the order to that table session.",
    ],
    howToUse: [
      "Review the quote and optionally add name, phone and a kitchen note.",
      "Press Place order once; retries reuse the same idempotency key.",
      "Continue to the order tracking page.",
    ],
    whatYouSee: [
      "Contact fields and kitchen note",
      "Priced line summary and total",
      "Dine-in or takeaway context",
    ],
  },
  {
    slug: "guest-tracking",
    title: "Order tracking",
    href: demo("/orders/[reference]"),
    isPattern: true,
    sectionId: "guest",
    icon: ScrollText,
    summary: "Timeline, items and service-call buttons for one order.",
    audience: ["Guests"],
    useCases: [
      "Watch the order move through accepted, ready, served and completed.",
      "Call a waiter for water, cutlery, assistance or the bill.",
    ],
    howToUse: [
      "Place an order from the device that should track it.",
      "Open the saved order from My orders.",
      "Tap a service button to notify the floor.",
    ],
    whatYouSee: [
      "Order reference, status and total",
      "Progress timeline with timestamps",
      "Items and service buttons",
    ],
    notes: [
      "Tracking requires the device token created with the order; the token is never put in the URL.",
    ],
  },
  {
    slug: "guest-orders",
    title: "My orders",
    href: demo("/orders"),
    sectionId: "guest",
    icon: Receipt,
    summary: "Orders saved on this device, newest first.",
    audience: ["Guests"],
    useCases: [
      "Reopen an order placed earlier on the same phone.",
      "Find an order reference without creating an account.",
    ],
    howToUse: [
      "Open My orders from the storefront header.",
      "Select an order to return to its tracking page.",
    ],
    whatYouSee: [
      "Reference, total and date per order",
      "Empty state on a fresh device",
    ],
  },
  {
    slug: "tenant-login",
    title: "Staff login",
    href: demo("/login"),
    sectionId: "guest",
    icon: KeyRound,
    summary: "Host-scoped sign-in for every staff role.",
    audience: ["Staff"],
    useCases: [
      "Sign in on a tenant subdomain and land on your home dashboard.",
      "Accept a one-time handoff token from the apex sign-in page.",
    ],
    howToUse: [
      "Open the tenant /login page.",
      "Enter the demo email and password.",
      "The role layout routes you to Admin, Manager, Waiter or Kitchen.",
    ],
    whatYouSee: [
      "Email and password fields",
      "Inline error for bad credentials",
      "Workspace-branded header",
    ],
  },
  {
    slug: "tenant-signup",
    title: "Staff signup",
    href: demo("/signup"),
    sectionId: "guest",
    icon: UserPlus,
    summary: "Self-registration for Waiter and Kitchen accounts, pending Admin approval.",
    audience: ["Staff"],
    useCases: [
      "Request access to a workspace without an invitation.",
      "Create a Kitchen or Waiter account and wait for approval.",
    ],
    howToUse: [
      "Open the tenant /signup page.",
      "Choose Waiter or Kitchen, then submit name, email and password.",
      "Wait for an Admin to approve you from Staff roles, then sign in on /login.",
    ],
    whatYouSee: [
      "Role selector (Waiter / Kitchen)",
      "Full name, email and password fields",
      "A pending-approval screen after signing in before approval",
    ],
    notes: [
      "Admin and Manager cannot be self-assigned; an Admin grants them from Staff roles.",
      "New accounts start inactive and cannot read panel data until approved.",
    ],
  },

  // ── Admin ──────────────────────────────────────────────────────────
  {
    slug: "admin-overview",
    title: "Admin overview",
    href: demo("/admin"),
    sectionId: "admin",
    icon: LayoutDashboard,
    summary: "Live KPIs, open-order pipeline, guest calls and low stock.",
    audience: ["Admins", "Owners"],
    useCases: [
      "Start a shift by checking gross sales, order count and open calls.",
      "Jump directly to the screen that can act on an alert.",
    ],
    howToUse: [
      "Sign in as an Admin and open /admin.",
      "Read the 7-day KPI strip and the open-order total.",
      "Use the Orders, Guest calls or Low stock cards to drill in.",
    ],
    whatYouSee: [
      "Gross, orders, average order and open orders",
      "Recent orders list",
      "New orders / guest calls / low stock cards",
    ],
  },
  {
    slug: "admin-orders",
    title: "Admin orders",
    href: demo("/admin/orders"),
    sectionId: "admin",
    icon: ShoppingCart,
    summary: "Every order with status filters and an audited cancel action.",
    audience: ["Admins"],
    useCases: [
      "Find an order by status or reference.",
      "Cancel an order with a recorded reason.",
    ],
    howToUse: [
      "Open /admin/orders and pick a status filter.",
      "Select the order reference to open its detail.",
      "Use Cancel order and enter a reason.",
    ],
    whatYouSee: [
      "Reference, status, payment and age",
      "Item count and total",
      "Cancel action with a reason dialog",
    ],
  },
  {
    slug: "admin-order-detail",
    title: "Admin order detail",
    href: demo("/admin/orders/[orderId]"),
    isPattern: true,
    sectionId: "admin",
    icon: ScrollText,
    summary: "Items, totals, payment state and cancellation for one order.",
    audience: ["Admins"],
    useCases: [
      "Inspect a disputed order line by line.",
      "Cancel an order after investigating a guest complaint.",
    ],
    howToUse: [
      "Open an order from Admin orders.",
      "Review items, station, status and totals.",
      "Cancel with a reason if the order can still be changed.",
    ],
    whatYouSee: [
      "Status and payment badges",
      "Item table and money breakdown",
      "Cancel action and cancellation reason",
    ],
  },
  {
    slug: "admin-kds",
    title: "Admin KDS monitor",
    href: demo("/admin/kds"),
    sectionId: "admin",
    icon: ChefHat,
    summary: "Read-only station board for accepted and preparing items.",
    audience: ["Admins", "Managers"],
    useCases: [
      "Monitor kitchen load without touching the line's screen.",
      "See which station has the oldest ticket.",
    ],
    howToUse: [
      "Open /admin/kds.",
      "Read the open-item count and station groups.",
      "Use the Kitchen panel to actually transition items.",
    ],
    whatYouSee: [
      "Station columns with tickets",
      "Item status badges and live age",
      "No Start/Ready controls",
    ],
  },
  {
    slug: "admin-tables",
    title: "Admin tables",
    href: demo("/admin/tables"),
    sectionId: "admin",
    icon: UtensilsCrossed,
    summary: "Floor-plan records, seats and open-session state.",
    audience: ["Admins"],
    useCases: [
      "Add a new table before opening the patio.",
      "Check which tables have open sessions.",
    ],
    howToUse: [
      "Open /admin/tables.",
      "Add or edit label, zone and seat count.",
      "Delete only when no session is open.",
    ],
    whatYouSee: [
      "Table cards with status badges",
      "Open-session indicator",
      "Add/Edit/Delete actions",
    ],
    notes: ["The API rejects deleting a table that has an open session."],
  },
  {
    slug: "admin-menu",
    title: "Admin menu",
    href: demo("/admin/menu"),
    sectionId: "admin",
    icon: BookOpen,
    summary: "Categories, dishes, prices, stations and availability.",
    audience: ["Admins"],
    useCases: [
      "Add a seasonal category and its dishes.",
      "Take an item off sale without deleting it.",
    ],
    howToUse: [
      "Open /admin/menu and select or create a category.",
      "Add an item with name, price, station and category.",
      "Use Mark sold out / Mark available during service.",
    ],
    whatYouSee: [
      "Category chips and item table",
      "Price, station and availability badge",
      "Edit/Delete and availability actions",
    ],
    notes: [
      "A category with items cannot be deleted until the items are moved or removed.",
    ],
  },
  {
    slug: "admin-roles",
    title: "Staff roles",
    href: demo("/admin/roles"),
    sectionId: "admin",
    icon: ShieldCheck,
    summary: "Grant Admin, Manager, Waiter and Kitchen roles; invite staff.",
    audience: ["Admins"],
    useCases: [
      "Give a shift lead Manager access alongside Waiter.",
      "Invite a teammate and assign a role after acceptance.",
    ],
    howToUse: [
      "Open /admin/roles.",
      "Toggle a role chip for a member.",
      "Use the invitation panel to invite or revoke by email.",
    ],
    whatYouSee: [
      "Member table with role chips",
      "Quick presets (Admin + Mgr / Floor + Kitchen)",
      "Pending invitations and Revoke",
    ],
    notes: [
      "The last Admin cannot be demoted; the API returns STATE_CONFLICT.",
    ],
  },
  {
    slug: "admin-customers",
    title: "Customers",
    href: demo("/admin/customers"),
    sectionId: "admin",
    icon: Heart,
    summary: "Guest profiles, consent, visits and lifetime spend.",
    audience: ["Admins"],
    useCases: [
      "Look up a guest by name, phone or email.",
      "Record notes and marketing consent.",
    ],
    howToUse: [
      "Open /admin/customers.",
      "Search and select a row, then press Edit.",
      "Save name, notes and consent.",
    ],
    whatYouSee: [
      "Search and result table",
      "Visit count and lifetime spend",
      "Edit dialog with consent checkbox",
    ],
    notes: [
      "Guest orders store contact details on the order; they do not currently create a CRM row automatically.",
    ],
  },
  {
    slug: "admin-employees",
    title: "Employees",
    href: demo("/admin/employees"),
    sectionId: "admin",
    icon: Users,
    summary: "HR records: role title, employment type and status.",
    audience: ["Admins"],
    useCases: [
      "Add a new hire to the team roster.",
      "Deactivate a departing employee without touching panel access.",
    ],
    howToUse: [
      "Open /admin/employees.",
      "Press Add employee and fill the HR fields.",
      "Use Deactivate/Activate or Delete.",
    ],
    whatYouSee: [
      "Name, role title, type and status",
      "Deactivate/Activate and Delete",
      "Create dialog",
    ],
    notes: [
      "Employee records are separate from Member roles; they do not grant dashboard access.",
    ],
  },
  {
    slug: "admin-inventory",
    title: "Inventory",
    href: demo("/admin/inventory"),
    sectionId: "admin",
    icon: Package,
    summary: "Ingredients, stock ledger, low stock and menu recipes.",
    audience: ["Admins"],
    useCases: [
      "Receive a delivery and record a stock movement.",
      "Attach a recipe so accepting an order deducts stock.",
    ],
    howToUse: [
      "Open /admin/inventory and use the Ingredients tab.",
      "Press Movement to record a receipt, waste or adjustment.",
      "Use the Recipes tab to select an item and save quantities.",
    ],
    whatYouSee: [
      "Ingredient stock and reorder state",
      "Movements ledger with type filters",
      "Recipe editor",
    ],
  },
  {
    slug: "admin-finance",
    title: "Finance",
    href: demo("/admin/finance"),
    sectionId: "admin",
    icon: CreditCard,
    summary: "Gross, net, tax, tips and payment-method mix.",
    audience: ["Admins"],
    useCases: [
      "Check today's collected cash/card split.",
      "Compare a range before reconciling the till.",
    ],
    howToUse: [
      "Open /admin/finance.",
      "Choose Today, 7 days or 30 days.",
      "Read the KPI cards and payment mix.",
    ],
    whatYouSee: [
      "Gross / net / tax / tips",
      "Payment mix by method",
      "Refunded and discounted totals",
    ],
  },
  {
    slug: "admin-reports",
    title: "Reports",
    href: demo("/admin/reports"),
    sectionId: "admin",
    icon: BarChart3,
    summary: "Daily sales and top menu items for a chosen range.",
    audience: ["Admins"],
    useCases: [
      "Identify the best-selling dishes over 7 or 30 days.",
      "Check daily gross sales for a week.",
    ],
    howToUse: [
      "Open /admin/reports.",
      "Switch the range preset.",
      "Read the daily table and item leaderboard.",
    ],
    whatYouSee: [
      "KPI strip",
      "Payment mix",
      "Daily sales table and top menu items",
    ],
  },
  {
    slug: "admin-offers",
    title: "Offers",
    href: demo("/admin/offers"),
    sectionId: "admin",
    icon: Tag,
    summary: "Discount codes with percent/fixed value, minimums and caps.",
    audience: ["Admins"],
    useCases: [
      "Launch a 15% weekday promotion.",
      "Pause a code without deleting its history.",
    ],
    howToUse: [
      "Open /admin/offers and press Create offer.",
      "Fill code, title, type, value and optional limits.",
      "Pause/Activate or Delete from the table.",
    ],
    whatYouSee: [
      "Code, value, minimum and redemptions",
      "Active/Paused state",
      "Create dialog whose submit validates the value",
    ],
  },
  {
    slug: "admin-service",
    title: "Service requests",
    href: demo("/admin/service-requests"),
    sectionId: "admin",
    icon: BellRing,
    summary: "Water, bill, assistance and cutlery calls from guests.",
    audience: ["Admins", "Managers"],
    useCases: [
      "Watch the open queue during a busy service.",
      "Acknowledge and resolve a call.",
    ],
    howToUse: [
      "Open /admin/service-requests.",
      "Filter Open / Acknowledged / Resolved.",
      "Acknowledge, then Resolve the request.",
    ],
    whatYouSee: [
      "Call type, table label, note and age",
      "Status badge",
      "Acknowledge and Resolve",
    ],
  },
  {
    slug: "admin-settings",
    title: "Settings and billing",
    href: demo("/admin/settings"),
    sectionId: "admin",
    icon: Settings,
    summary: "Workspace profile, timezone, currency and plan details.",
    audience: ["Admins"],
    useCases: [
      "Rename the workspace or change its reporting timezone.",
      "Check the trial/renewal date on the current plan.",
    ],
    howToUse: [
      "Open /admin/settings.",
      "Edit name, timezone or currency and save.",
      "Read Plan & billing below the form.",
    ],
    whatYouSee: [
      "Editable workspace fields and read-only slug",
      "Plan, status and renewal/trial date",
      "Save confirmation",
    ],
  },

  // ── Manager ────────────────────────────────────────────────────────
  {
    slug: "manager-overview",
    title: "Manager overview",
    href: demo("/manager"),
    sectionId: "manager",
    icon: LayoutDashboard,
    summary:
      "Open orders, awaiting acceptance, guest calls and occupied tables.",
    audience: ["Managers"],
    useCases: [
      "See the shift at a glance before walking the floor.",
      "Jump into live orders or guest calls.",
    ],
    howToUse: [
      "Sign in as Manager and open /manager.",
      "Read the four KPI cards.",
      "Open Live orders for the full queue.",
    ],
    whatYouSee: [
      "Four live KPI cards",
      "Recent orders list",
      "Open live orders action",
    ],
  },
  {
    slug: "manager-orders",
    title: "Live orders",
    href: demo("/manager/orders"),
    sectionId: "manager",
    icon: ClipboardList,
    summary: "Accept submitted orders and cancel with a reason.",
    audience: ["Managers"],
    useCases: [
      "Accept a new guest or waiter order.",
      "Cancel an order when the kitchen cannot fulfil it.",
    ],
    howToUse: [
      "Open /manager/orders.",
      "Filter by status.",
      "Press Accept or Cancel; cancellation requires a reason.",
    ],
    whatYouSee: [
      "Order cards with status and age",
      "Accept / Cancel actions",
      "Live 10-second refresh",
    ],
  },
  {
    slug: "manager-order-detail",
    title: "Manager order detail",
    href: demo("/manager/orders/[orderId]"),
    isPattern: true,
    sectionId: "manager",
    icon: ScrollText,
    summary: "Items, totals, accept and cancel for one order.",
    audience: ["Managers"],
    useCases: [
      "Inspect the item list before accepting a large order.",
      "Cancel after confirming with the kitchen.",
    ],
    howToUse: [
      "Open the detail route from the order context.",
      "Review items and totals.",
      "Use Accept order or Cancel.",
    ],
    whatYouSee: [
      "Status/payment badges",
      "Item and totals tables",
      "Accept and Cancel controls",
    ],
  },
  {
    slug: "manager-floor",
    title: "Floor",
    href: demo("/manager/floor"),
    sectionId: "manager",
    icon: MapPin,
    summary: "Occupancy stats and per-table session state.",
    audience: ["Managers"],
    useCases: [
      "Find the longest-running table session.",
      "Clear a table once guests have left.",
    ],
    howToUse: [
      "Open /manager/floor.",
      "Scan the occupancy cards.",
      "Press Clear table and confirm.",
    ],
    whatYouSee: [
      "Occupied/free/cleaning counts",
      "Guest count and session age",
      "Clear table action",
    ],
  },
  {
    slug: "manager-service",
    title: "Guest calls",
    href: demo("/manager/service-requests"),
    sectionId: "manager",
    icon: BellRing,
    summary: "Manager view of the guest service queue.",
    audience: ["Managers"],
    useCases: [
      "Cover the floor when waiters are busy.",
      "Resolve a call that was acknowledged earlier.",
    ],
    howToUse: [
      "Open /manager/service-requests.",
      "Filter by status.",
      "Acknowledge and/or Resolve.",
    ],
    whatYouSee: [
      "Call type, table and age",
      "Status filter chips",
      "Acknowledge / Resolve",
    ],
  },
  {
    slug: "manager-payments",
    title: "Payments",
    href: demo("/manager/payments"),
    sectionId: "manager",
    icon: CreditCard,
    summary: "Captured payments and refunds, newest first.",
    audience: ["Managers"],
    useCases: [
      "Verify that a table was actually paid.",
      "Check the day's captured/refunded totals.",
    ],
    howToUse: [
      "Open /manager/payments.",
      "Read the reference, method and amount.",
      "Use the Admin refund API for refunds.",
    ],
    whatYouSee: [
      "Reference and order id",
      "Type, method and amount",
      "Captured/refunded summary",
    ],
  },
  {
    slug: "manager-availability",
    title: "Availability",
    href: demo("/manager/menu/availability"),
    sectionId: "manager",
    icon: BookOpen,
    summary: "Sell out or restore menu items during service.",
    audience: ["Managers"],
    useCases: [
      "Mark the last portion of a dish sold out.",
      "Restore an item when a new batch is ready.",
    ],
    howToUse: [
      "Open /manager/menu/availability.",
      "Find the item in its category.",
      "Press Sell out or Restore.",
    ],
    whatYouSee: [
      "Category sections and items",
      "Availability badge",
      "Sell out / Restore action",
    ],
    notes: ["Changes are visible to guests and waiters immediately."],
  },
  {
    slug: "manager-operations",
    title: "Service controls",
    href: demo("/manager/operations"),
    sectionId: "manager",
    icon: Settings,
    summary: "Accepting-orders switch, ETA override and service notice.",
    audience: ["Managers"],
    useCases: [
      "Pause new orders during a kitchen backlog.",
      "Set a temporary ETA or publish a service notice.",
    ],
    howToUse: [
      "Open /manager/operations.",
      "Uncheck Accepting orders to pause ordering.",
      "Set an ETA/notice and press Save controls.",
    ],
    whatYouSee: [
      "Accepting-orders checkbox",
      "ETA override and notice fields",
      "Save confirmation",
    ],
    notes: [
      "Pausing ordering makes storefront order creation return STATE_CONFLICT.",
    ],
  },
  {
    slug: "manager-activity",
    title: "Activity log",
    href: demo("/manager/operations/activity-log"),
    sectionId: "manager",
    icon: Activity,
    summary: "Audited changes across the workspace, newest first.",
    audience: ["Managers"],
    useCases: [
      "Confirm who accepted or cancelled an order.",
      "Filter to a specific action while investigating.",
    ],
    howToUse: [
      "Open /manager/operations/activity-log.",
      "Type an action such as order.accepted.",
      "Press Filter to narrow the feed.",
    ],
    whatYouSee: [
      "Action, entity, actor and time",
      "Action filter input",
      "15-second refresh",
    ],
  },

  // ── Waiter ─────────────────────────────────────────────────────────
  {
    slug: "waiter-floor",
    title: "Waiter floor",
    href: demo("/waiter"),
    sectionId: "waiter",
    icon: ClipboardList,
    summary: "Your tables, status and open sessions.",
    audience: ["Waiters"],
    useCases: [
      "Find a free table to seat new guests.",
      "Open a table workspace for an existing session.",
    ],
    howToUse: [
      "Sign in as Waiter and open /waiter.",
      "Read the table cards and session age.",
      "Tap a table to open its workspace.",
    ],
    whatYouSee: [
      "Table cards with status",
      "Guest count and session age",
      "Open/occupied summary",
    ],
  },
  {
    slug: "waiter-table",
    title: "Table workspace",
    href: demo("/waiter/table/[tableId]"),
    isPattern: true,
    sectionId: "waiter",
    icon: UtensilsCrossed,
    summary: "Seat, order, serve, pay and clear one table.",
    audience: ["Waiters"],
    useCases: [
      "Seat a walk-in and send the first order.",
      "Serve ready items and capture a full or partial payment.",
    ],
    howToUse: [
      "Open a table from the floor.",
      "Seat guests with a guest count if the table is free.",
      "Add menu items, send the order, then serve/pay/clear.",
    ],
    whatYouSee: [
      "Seat panel or open session",
      "Menu picker and cart subtotal",
      "Order cards with Serve and Pay actions",
    ],
    notes: [
      "Sending an order uses a client-generated idempotency key.",
      "Clearing a table closes the session but does not take payment.",
    ],
  },
  {
    slug: "waiter-requests",
    title: "Waiter guest calls",
    href: demo("/waiter/requests"),
    sectionId: "waiter",
    icon: BellRing,
    summary: "The floor's water, cutlery, bill and assistance queue.",
    audience: ["Waiters"],
    useCases: [
      "Pick up the next guest call.",
      "Resolve a call after delivering the request.",
    ],
    howToUse: [
      "Open the Requests tab.",
      "Acknowledge the call.",
      "Resolve it once handled.",
    ],
    whatYouSee: [
      "Call type, table and age",
      "Open/acknowledged/resolved filters",
      "Acknowledge / Resolve",
    ],
  },

  // ── Kitchen ────────────────────────────────────────────────────────
  {
    slug: "kitchen-display",
    title: "Kitchen display",
    href: demo("/kitchen"),
    sectionId: "kitchen",
    icon: ChefHat,
    summary: "Station-grouped tickets with Start and Ready transitions.",
    audience: ["Kitchen"],
    useCases: [
      "Cook tickets oldest first by station.",
      "Mark an item ready so the waiter can serve it.",
    ],
    howToUse: [
      "Sign in as Kitchen and open /kitchen.",
      "Press Start on a pending item.",
      "Press Ready when the dish leaves the pass.",
    ],
    whatYouSee: [
      "Station columns with tickets",
      "Age timer and item status badges",
      "Start / Ready buttons",
    ],
    notes: [
      "Only accepted, preparing and ready orders appear; submitted orders are not tickets yet.",
    ],
  },

  // ── Platform ───────────────────────────────────────────────────────
  {
    slug: "create-workspace",
    title: "Create workspace",
    href: "/create-workspace",
    sectionId: "platform",
    icon: Store,
    summary: "Self-serve tenant signup with a 14-day trial.",
    audience: ["Owners"],
    useCases: [
      "Create a new restaurant workspace and subdomain.",
      "Start a trial without a credit card.",
    ],
    howToUse: [
      "Open /create-workspace.",
      "Choose a plan, workspace name, slug and owner account.",
      "Submit and continue to the tenant dashboard.",
    ],
    whatYouSee: [
      "Plan cards (Starter/Growth/Pro)",
      "Workspace name + slug with validation",
      "Owner email/password fields",
    ],
  },
  {
    slug: "invitation-accept",
    title: "Accept invitation",
    href: demo("/invitations/accept?id=[invitationId]"),
    isPattern: true,
    sectionId: "platform",
    icon: UserPlus,
    summary: "Accept a workspace invitation while signed in.",
    audience: ["Invited staff"],
    useCases: [
      "Join a workspace after an Admin invites your email.",
      "Land in the workspace so an Admin can assign a role.",
    ],
    howToUse: [
      "Open the link from the invitation.",
      "Sign in with the invited email if prompted.",
      "An Admin grants your role from Staff roles.",
    ],
    whatYouSee: [
      "Accepting invitation state",
      "Success redirect or an error with sign-in retry",
    ],
  },
  {
    slug: "access-states",
    title: "Access and billing states",
    href: demo("/subscription-inactive"),
    sectionId: "platform",
    icon: ShieldAlert,
    summary: "Clear screens for forbidden access and inactive subscriptions.",
    audience: ["Staff"],
    useCases: [
      "Understand why a panel is blocked.",
      "Have an Admin renew a lapsed subscription.",
    ],
    howToUse: [
      "Open a panel your role does not own to see /forbidden.",
      "Open a dash panel while billing is lapsed to see /subscription-inactive.",
    ],
    whatYouSee: [
      "Access denied explanation",
      "Subscription inactive explanation",
      "Back-to-sign-in links",
    ],
    notes: ["Admins keep access during a lapse so they can repair billing."],
  },
]

// ────────────────────────────────────────────────────────────────────────
// API surface
// ────────────────────────────────────────────────────────────────────────

export type ApiRoute = {
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"
  path: string
  summary: string
  module: string
}

export const API_ROUTES: ApiRoute[] = [
  // Identity & tenancy
  {
    method: "POST",
    path: "/api/auth/sign-in/email",
    summary: "Better Auth email sign-in",
    module: "auth",
  },
  {
    method: "POST",
    path: "/api/workspaces",
    summary: "Create a workspace, owner and trial",
    module: "workspaces",
  },
  {
    method: "GET",
    path: "/api/health",
    summary: "Liveness / readiness probe",
    module: "health",
  },

  // Storefront
  {
    method: "GET",
    path: "/api/v1/storefront/menu",
    summary: "Guest menu with active categories",
    module: "storefront",
  },
  {
    method: "GET",
    path: "/api/v1/storefront/offers",
    summary: "Active guest offer codes",
    module: "storefront",
  },
  {
    method: "POST",
    path: "/api/v1/storefront/quote",
    summary: "Price a cart server-side",
    module: "storefront",
  },
  {
    method: "POST",
    path: "/api/v1/storefront/orders",
    summary: "Place an idempotent guest order",
    module: "storefront",
  },
  {
    method: "GET",
    path: "/api/v1/storefront/orders/[reference]",
    summary: "Track an order with its token",
    module: "storefront",
  },
  {
    method: "POST",
    path: "/api/v1/storefront/orders/[reference]/service-requests",
    summary: "Call a waiter from an order",
    module: "storefront",
  },

  // Admin
  {
    method: "GET",
    path: "/api/v1/admin/orders",
    summary: "List orders with filters",
    module: "admin/orders",
  },
  {
    method: "GET",
    path: "/api/v1/admin/orders/[orderId]",
    summary: "Read one order",
    module: "admin/orders",
  },
  {
    method: "POST",
    path: "/api/v1/admin/orders/[orderId]/cancel",
    summary: "Audited order cancellation",
    module: "admin/orders",
  },
  {
    method: "GET",
    path: "/api/v1/admin/menu",
    summary: "Categories and items",
    module: "admin/menu",
  },
  {
    method: "POST",
    path: "/api/v1/admin/menu/categories",
    summary: "Create a category",
    module: "admin/menu",
  },
  {
    method: "POST",
    path: "/api/v1/admin/menu/items",
    summary: "Create a menu item",
    module: "admin/menu",
  },
  {
    method: "PATCH",
    path: "/api/v1/admin/menu/items/[itemId]/availability",
    summary: "Toggle item availability",
    module: "admin/menu",
  },
  {
    method: "GET",
    path: "/api/v1/admin/tables",
    summary: "Floor-plan tables and sessions",
    module: "admin/tables",
  },
  {
    method: "GET",
    path: "/api/v1/admin/kds/tickets",
    summary: "Read-only KDS station feed",
    module: "admin/kds",
  },
  {
    method: "GET",
    path: "/api/v1/admin/members",
    summary: "Workspace members",
    module: "admin/identity",
  },
  {
    method: "PATCH",
    path: "/api/v1/admin/members/[memberId]",
    summary: "Update app roles",
    module: "admin/identity",
  },
  {
    method: "POST",
    path: "/api/v1/admin/invitations",
    summary: "Invite a teammate",
    module: "admin/invitations",
  },
  {
    method: "GET",
    path: "/api/v1/admin/customers",
    summary: "Search customer profiles",
    module: "admin/customers",
  },
  {
    method: "GET",
    path: "/api/v1/admin/employees",
    summary: "List HR records",
    module: "admin/employees",
  },
  {
    method: "GET",
    path: "/api/v1/admin/inventory/ingredients",
    summary: "Ingredients and stock",
    module: "admin/inventory",
  },
  {
    method: "POST",
    path: "/api/v1/admin/inventory/ingredients/[ingredientId]/movements",
    summary: "Record stock movement",
    module: "admin/inventory",
  },
  {
    method: "PUT",
    path: "/api/v1/admin/menu/items/[itemId]/recipe",
    summary: "Replace a recipe atomically",
    module: "admin/inventory",
  },
  {
    method: "GET",
    path: "/api/v1/admin/finance/summary",
    summary: "Sales and payment summary",
    module: "admin/finance",
  },
  {
    method: "GET",
    path: "/api/v1/admin/reports/sales",
    summary: "Daily sales report",
    module: "admin/reports",
  },
  {
    method: "GET",
    path: "/api/v1/admin/reports/menu-performance",
    summary: "Top items by revenue",
    module: "admin/reports",
  },
  {
    method: "GET",
    path: "/api/v1/admin/audit-logs",
    summary: "Filterable audit trail",
    module: "admin/audit",
  },
  {
    method: "GET",
    path: "/api/v1/admin/service-requests",
    summary: "Guest service queue",
    module: "admin/service",
  },
  {
    method: "POST",
    path: "/api/v1/admin/service-requests/[requestId]/resolve",
    summary: "Resolve a guest call",
    module: "admin/service",
  },
  {
    method: "GET",
    path: "/api/v1/admin/offers",
    summary: "Discount codes",
    module: "admin/offers",
  },
  {
    method: "GET",
    path: "/api/v1/admin/settings",
    summary: "Workspace profile",
    module: "admin/settings",
  },
  {
    method: "PATCH",
    path: "/api/v1/admin/settings",
    summary: "Update workspace profile",
    module: "admin/settings",
  },
  {
    method: "GET",
    path: "/api/v1/admin/billing",
    summary: "Latest subscription",
    module: "admin/settings",
  },
  {
    method: "POST",
    path: "/api/v1/admin/payments/[paymentId]/refund",
    summary: "Refund a captured payment",
    module: "admin/payments",
  },

  // Manager
  {
    method: "GET",
    path: "/api/v1/manager/orders",
    summary: "Live service queue",
    module: "manager/orders",
  },
  {
    method: "POST",
    path: "/api/v1/manager/orders/[orderId]/accept",
    summary: "Accept a submitted order",
    module: "manager/orders",
  },
  {
    method: "POST",
    path: "/api/v1/manager/orders/[orderId]/cancel",
    summary: "Cancel with a reason",
    module: "manager/orders",
  },
  {
    method: "GET",
    path: "/api/v1/manager/floor",
    summary: "Tables and open sessions",
    module: "manager/floor",
  },
  {
    method: "POST",
    path: "/api/v1/manager/floor/tables/[tableId]/clear",
    summary: "Close a session",
    module: "manager/floor",
  },
  {
    method: "GET",
    path: "/api/v1/manager/menu/availability",
    summary: "Menu with availability",
    module: "manager/menu",
  },
  {
    method: "PATCH",
    path: "/api/v1/manager/menu/items/[itemId]/availability",
    summary: "Sell out or restore an item",
    module: "manager/menu",
  },
  {
    method: "GET",
    path: "/api/v1/manager/operations",
    summary: "Branch service controls",
    module: "manager/operations",
  },
  {
    method: "PATCH",
    path: "/api/v1/manager/operations",
    summary: "Update ordering/ETA/notice",
    module: "manager/operations",
  },
  {
    method: "GET",
    path: "/api/v1/manager/activity",
    summary: "Manager audit feed",
    module: "manager/activity",
  },
  {
    method: "GET",
    path: "/api/v1/manager/payments",
    summary: "Captured payments",
    module: "manager/payments",
  },
  {
    method: "GET",
    path: "/api/v1/manager/service-requests",
    summary: "Guest-call queue",
    module: "manager/service",
  },

  // Waiter
  {
    method: "GET",
    path: "/api/v1/waiter/floor",
    summary: "Waiter floor",
    module: "waiter/floor",
  },
  {
    method: "GET",
    path: "/api/v1/waiter/tables/[tableId]",
    summary: "One table and session",
    module: "waiter/floor",
  },
  {
    method: "POST",
    path: "/api/v1/waiter/tables/[tableId]/seat",
    summary: "Seat guests",
    module: "waiter/floor",
  },
  {
    method: "POST",
    path: "/api/v1/waiter/tables/[tableId]/clear",
    summary: "Clear a table",
    module: "waiter/floor",
  },
  {
    method: "GET",
    path: "/api/v1/waiter/menu",
    summary: "Available order-taking menu",
    module: "waiter/menu",
  },
  {
    method: "POST",
    path: "/api/v1/waiter/orders",
    summary: "Send an idempotent order",
    module: "waiter/orders",
  },
  {
    method: "POST",
    path: "/api/v1/waiter/orders/[orderId]/items/[itemId]/serve",
    summary: "Serve a ready item",
    module: "waiter/orders",
  },
  {
    method: "POST",
    path: "/api/v1/waiter/orders/[orderId]/payments",
    summary: "Capture full/partial payment",
    module: "waiter/payments",
  },
  {
    method: "GET",
    path: "/api/v1/waiter/orders/[orderId]/payments",
    summary: "Read balance and payments",
    module: "waiter/payments",
  },
  {
    method: "GET",
    path: "/api/v1/waiter/service-requests",
    summary: "Guest-call queue",
    module: "waiter/service",
  },

  // Kitchen
  {
    method: "GET",
    path: "/api/v1/kitchen/tickets",
    summary: "Station-grouped open tickets",
    module: "kitchen",
  },
  {
    method: "POST",
    path: "/api/v1/kitchen/items/[itemId]/start",
    summary: "Start preparing an item",
    module: "kitchen",
  },
  {
    method: "POST",
    path: "/api/v1/kitchen/items/[itemId]/ready",
    summary: "Mark an item ready",
    module: "kitchen",
  },
]

// ────────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────────

export function routesBySection(sectionId: Section["id"]): Route[] {
  return ROUTES.filter((r) => r.sectionId === sectionId)
}

export function findSectionForRoute(slug: string): Section | undefined {
  const r = ROUTES.find((x) => x.slug === slug)
  if (!r) return undefined
  return SECTIONS.find((s) => s.id === r.sectionId)
}
