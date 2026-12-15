/**
 * Demo seed: one restaurant tenant he can log into and order from.
 *
 * Run with: pnpm db:seed
 *
 * Idempotent by design: everything owned by the `demo` organisation plus the
 * four demo accounts is deleted first, then recreated. No other tenant is
 * touched.
 */
import "dotenv/config"

import { createHash } from "node:crypto"

import type { Prisma } from "@prisma/client"
import { hashPassword } from "better-auth/crypto"

import { prisma } from "@/lib/prisma"
import { priceOrder, type PricedLineInput } from "@/modules/orders/orders.rules"

// Overridable for hosts where the tenant slug comes from the service
// subdomain (e.g. Render: resto-demo-client.onrender.com).
const DEMO_SLUG = process.env.DEMO_SLUG?.trim() || "demo"

const demoUsers = [
  {
    key: "admin",
    id: "demo-user-admin",
    email: "admin@demo.local",
    name: "Demo Admin",
    password: "DemoAdmin123!",
    role: "Admin" as const,
  },
  {
    key: "manager",
    id: "demo-user-manager",
    email: "manager@demo.local",
    name: "Demo Manager",
    password: "DemoManager123!",
    role: "Manager" as const,
  },
  {
    key: "waiter",
    id: "demo-user-waiter",
    email: "waiter@demo.local",
    name: "Demo Waiter",
    password: "DemoWaiter123!",
    role: "Waiter" as const,
  },
  {
    key: "kitchen",
    id: "demo-user-kitchen",
    email: "kitchen@demo.local",
    name: "Demo Kitchen",
    password: "DemoKitchen123!",
    role: "Kitchen" as const,
  },
]

type MenuItemSeed = {
  id: string
  name: string
  description: string
  priceMinor: number
  station: string
  available?: boolean
  featured?: boolean
  soldOutUntil?: Date | null
  modifiers?: Prisma.InputJsonValue
}

type MenuCategorySeed = {
  id: string
  name: string
  slug: string
  position: number
  items: MenuItemSeed[]
}

const sizeModifier = (largePriceMinor: number): Prisma.InputJsonValue => [
  {
    name: "Size",
    required: true,
    min: 1,
    max: 1,
    options: [
      { name: "Regular", priceMinor: 0 },
      { name: "Large", priceMinor: largePriceMinor },
    ],
  },
]

const now = new Date()
const minutesAgo = (minutes: number): Date =>
  new Date(now.getTime() - minutes * 60_000)
const daysAgo = (days: number): Date =>
  new Date(now.getTime() - days * 86_400_000)
const daysFromNow = (days: number): Date =>
  new Date(now.getTime() + days * 86_400_000)

const menu: MenuCategorySeed[] = [
  {
    id: "demo-cat-coffee",
    name: "Coffee & Tea",
    slug: "coffee-tea",
    position: 1,
    items: [
      {
        id: "demo-item-espresso",
        name: "Double Espresso",
        description: "Two shots of our house blend, pulled to order.",
        priceMinor: 350,
        station: "Bar",
        featured: true,
        modifiers: [
          {
            name: "Milk",
            required: false,
            min: 0,
            max: 1,
            options: [
              { name: "Oat", priceMinor: 50 },
              { name: "Whole", priceMinor: 0 },
            ],
          },
        ],
      },
      {
        id: "demo-item-flat-white",
        name: "Flat White",
        description: "Velvety steamed milk over a double ristretto.",
        priceMinor: 450,
        station: "Bar",
      },
      {
        id: "demo-item-cappuccino",
        name: "Cappuccino",
        description: "Espresso, steamed milk and a deep foam cap.",
        priceMinor: 450,
        station: "Bar",
      },
      {
        id: "demo-item-masala-chai",
        name: "Masala Chai",
        description: "Black tea simmered with cardamom, clove and cinnamon.",
        priceMinor: 400,
        station: "Bar",
      },
      {
        id: "demo-item-iced-lemon-tea",
        name: "Iced Lemon Tea",
        description: "Cold-brewed black tea with fresh lemon and mint.",
        priceMinor: 375,
        station: "Bar",
      },
    ],
  },
  {
    id: "demo-cat-breakfast",
    name: "Breakfast",
    slug: "breakfast",
    position: 2,
    items: [
      {
        id: "demo-item-avocado-toast",
        name: "Avocado Toast",
        description: "Sourdough, smashed avocado, chilli flakes and a poached egg.",
        priceMinor: 950,
        station: "Kitchen",
        modifiers: [
          {
            name: "Add",
            required: false,
            min: 0,
            max: 2,
            options: [
              { name: "Extra egg", priceMinor: 150 },
              { name: "Smoked salmon", priceMinor: 350 },
            ],
          },
        ],
      },
      {
        id: "demo-item-pancakes",
        name: "Buttermilk Pancakes",
        description: "Stack of three with maple syrup, butter and berries.",
        priceMinor: 1100,
        station: "Kitchen",
        featured: true,
      },
      {
        id: "demo-item-shakshuka",
        name: "Shakshuka",
        description: "Eggs baked in spiced tomato and pepper sauce, with pita.",
        priceMinor: 1250,
        station: "Kitchen",
      },
      {
        id: "demo-item-croissant",
        name: "Butter Croissant",
        description: "Laminated 24 hours in-house, baked each morning.",
        priceMinor: 400,
        station: "Kitchen",
        soldOutUntil: daysFromNow(1),
      },
    ],
  },
  {
    id: "demo-cat-starters",
    name: "Starters",
    slug: "starters",
    position: 3,
    items: [
      {
        id: "demo-item-calamari",
        name: "Crispy Calamari",
        description: "Lightly battered squid with lemon aioli.",
        priceMinor: 1295,
        station: "Kitchen",
      },
      {
        id: "demo-item-truffle-fries",
        name: "Truffle Parmesan Fries",
        description: "Hand-cut fries, truffle oil, parmesan and parsley.",
        priceMinor: 795,
        station: "Kitchen",
        featured: true,
      },
      {
        id: "demo-item-wings",
        name: "Buffalo Chicken Wings",
        description: "Six wings tossed in buffalo sauce, blue cheese dip.",
        priceMinor: 1195,
        station: "Kitchen",
        modifiers: [
          {
            name: "Heat",
            required: true,
            min: 1,
            max: 1,
            options: [
              { name: "Mild", priceMinor: 0 },
              { name: "Hot", priceMinor: 0 },
              { name: "Extra hot", priceMinor: 0 },
            ],
          },
        ],
      },
      {
        id: "demo-item-tomato-soup",
        name: "Tomato Basil Soup",
        description: "Slow-roasted tomatoes, basil oil, grilled sourdough.",
        priceMinor: 650,
        station: "Kitchen",
      },
    ],
  },
  {
    id: "demo-cat-mains",
    name: "Mains",
    slug: "mains",
    position: 4,
    items: [
      {
        id: "demo-item-burger",
        name: "Grilled Chicken Burger",
        description: "Chargrilled chicken, pickles, lettuce and garlic aioli.",
        priceMinor: 1550,
        station: "Grill",
        modifiers: [
          {
            name: "Extras",
            required: false,
            min: 0,
            max: 3,
            options: [
              { name: "Extra cheese", priceMinor: 100 },
              { name: "Bacon", priceMinor: 200 },
              { name: "Fried egg", priceMinor: 120 },
            ],
          },
        ],
      },
      {
        id: "demo-item-ribeye",
        name: "10oz Ribeye Steak",
        description: "Dry-aged ribeye with peppercorn sauce and fries.",
        priceMinor: 3200,
        station: "Grill",
        featured: true,
        modifiers: [
          {
            name: "Doneness",
            required: true,
            min: 1,
            max: 1,
            options: [
              { name: "Medium rare", priceMinor: 0 },
              { name: "Medium", priceMinor: 0 },
              { name: "Well done", priceMinor: 0 },
            ],
          },
        ],
      },
      {
        id: "demo-item-risotto",
        name: "Wild Mushroom Risotto",
        description: "Arborio rice, porcini, thyme and aged parmesan.",
        priceMinor: 1850,
        station: "Kitchen",
        available: false,
      },
      {
        id: "demo-item-salmon",
        name: "Pan-Seared Salmon",
        description: "Crisp-skin salmon, crushed potatoes and dill butter.",
        priceMinor: 2450,
        station: "Kitchen",
      },
      {
        id: "demo-item-pizza",
        name: "Margherita Pizza",
        description: "San Marzano tomato, fior di latte and fresh basil.",
        priceMinor: 1450,
        station: "Kitchen",
        featured: true,
        modifiers: [sizeModifier(400)],
      },
      {
        id: "demo-item-rogan-josh",
        name: "Lamb Rogan Josh",
        description: "Slow-cooked lamb, Kashmiri chilli, basmati rice.",
        priceMinor: 2150,
        station: "Kitchen",
      },
    ],
  },
  {
    id: "demo-cat-desserts",
    name: "Desserts",
    slug: "desserts",
    position: 5,
    items: [
      {
        id: "demo-item-lava-cake",
        name: "Chocolate Lava Cake",
        description: "Warm dark chocolate cake with vanilla ice cream.",
        priceMinor: 850,
        station: "Kitchen",
        featured: true,
      },
      {
        id: "demo-item-cheesecake",
        name: "New York Cheesecake",
        description: "Baked vanilla cheesecake with berry compote.",
        priceMinor: 750,
        station: "Kitchen",
      },
      {
        id: "demo-item-sorbet",
        name: "Mango Sorbet",
        description: "Two scoops of Alphonso mango sorbet.",
        priceMinor: 600,
        station: "Kitchen",
      },
    ],
  },
]

const tables = [
  { id: "demo-table-1", label: "T1", zone: "Main", seats: 2, status: "free" as const },
  { id: "demo-table-2", label: "T2", zone: "Main", seats: 4, status: "free" as const },
  { id: "demo-table-3", label: "T3", zone: "Main", seats: 2, status: "occupied" as const },
  { id: "demo-table-4", label: "T4", zone: "Main", seats: 4, status: "occupied" as const },
  { id: "demo-table-5", label: "T5", zone: "Main", seats: 4, status: "occupied" as const },
  { id: "demo-table-6", label: "T6", zone: "Terrace", seats: 6, status: "reserved" as const },
  { id: "demo-table-7", label: "T7", zone: "Terrace", seats: 4, status: "free" as const },
  { id: "demo-table-8", label: "T8", zone: "Terrace", seats: 2, status: "cleaning" as const },
  { id: "demo-table-9", label: "T9", zone: "Bar", seats: 2, status: "free" as const },
  { id: "demo-table-10", label: "T10", zone: "Bar", seats: 2, status: "free" as const },
]

function hashGuestToken(value: string): string {
  return createHash("sha256").update(value).digest("hex")
}

async function main(): Promise<void> {
  const passwords = await Promise.all(
    demoUsers.map(async (user) => ({
      id: user.id,
      password: await hashPassword(user.password),
    })),
  )
  const passwordById = new Map(passwords.map((row) => [row.id, row.password]))

  const menuById = new Map(
    menu.flatMap((category) =>
      category.items.map((item) => [
        item.id,
        { ...item, categoryId: category.id },
      ]),
    ),
  )

  const counts = await prisma.$transaction(
    async (tx) => {
      // 1. Remove the previous demo tenant. OrderItem rows go with their Order
      //    (Cascade); nothing outside the demo tenant is touched.
      // Match by slug OR the fixed demo id: if DEMO_SLUG changed since the
      // last seed, the old org still holds id "demo-org" under the old slug
      // and recreating it would hit a unique-constraint crash (P2002).
      const existing = await tx.organization.findFirst({
        where: { OR: [{ slug: DEMO_SLUG }, { id: "demo-org" }] },
        select: { id: true },
      })
      if (existing) {
        await tx.organization.delete({ where: { id: existing.id } })
      }

      // 2. Accounts + memberships. Users are upserted, not deleted, so a demo
      //    account that also owns another workspace is never removed. Passwords
      //    use better-auth's own hasher, so /api/auth/sign-in/email accepts them.
      const userIdByKey = new Map<string, string>()
      for (const user of demoUsers) {
        const row = await tx.user.upsert({
          where: { email: user.email },
          update: { name: user.name, emailVerified: true },
          create: {
            id: user.id,
            email: user.email,
            name: user.name,
            emailVerified: true,
          },
          select: { id: true },
        })
        userIdByKey.set(user.key, row.id)

        await tx.account.deleteMany({
          where: { userId: row.id, providerId: "credential" },
        })
        await tx.account.create({
          data: {
            id: `demo-account-${user.key}`,
            accountId: row.id,
            userId: row.id,
            providerId: "credential",
            password: passwordById.get(user.id)!,
          },
        })
      }

      const organization = await tx.organization.create({
        data: {
          id: "demo-org",
          name: "Demo Bistro",
          slug: DEMO_SLUG,
          ownerId: userIdByKey.get("admin")!,
          primaryColor: "#0f766e",
          timezone: "Asia/Dhaka",
          defaultCurrency: "USD",
          status: "active",
          metadata: { demo: true },
        },
      })

      for (const user of demoUsers) {
        await tx.member.create({
          data: {
            id: `demo-member-${user.key}`,
            organizationId: organization.id,
            userId: userIdByKey.get(user.key)!,
            isActive: true,
            roles: [user.role],
          },
        })
      }

      // Demo billing: an active growth subscription plus one settled manual
      // invoice so the billing screen has history with zero provider keys.
      // Amounts are DEMO values, not final prices.
      const periodStart = new Date()
      const periodEnd = daysFromNow(365)
      await tx.subscription.create({
        data: {
          id: "demo-subscription",
          organizationId: organization.id,
          planKey: "growth",
          interval: "monthly",
          status: "active",
          provider: "manual",
          currency: "USD",
          currentPeriodStart: periodStart,
          currentPeriodEnd: periodEnd,
          trialEndsAt: daysFromNow(14),
          graceEndsAt: daysFromNow(372),
        },
      })
      await tx.subscriptionInvoice.create({
        data: {
          id: "demo-subscription-invoice",
          organizationId: organization.id,
          subscriptionId: "demo-subscription",
          planKey: "growth",
          interval: "monthly",
          amountMinor: 7_900,
          currency: "USD",
          provider: "manual",
          providerRef: "demo-manual-invoice",
          status: "paid",
          periodStart,
          periodEnd,
          paidAt: periodStart,
        },
      })

      const branch = await tx.branch.create({
        data: {
          id: "demo-branch-main",
          organizationId: organization.id,
          name: "Demo Bistro — Main Branch",
          description:
            "A neighbourhood bistro serving all-day breakfast, small plates and slow-cooked mains.",
          address: "12 Gulshan Avenue, Dhaka 1212, Bangladesh",
          phone: "+8801700000000",
          email: "hello@demobistro.example",
          bannerUrl:
            "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1600&q=80",
          logoUrl:
            "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=256&q=80",
          openingHours: {
            sun: { open: "09:00", close: "22:00" },
            mon: { open: "08:00", close: "22:00" },
            tue: { open: "08:00", close: "22:00" },
            wed: { open: "08:00", close: "22:00" },
            thu: { open: "08:00", close: "22:00" },
            fri: { open: "08:00", close: "23:00" },
            sat: { open: "09:00", close: "23:00" },
          },
          socialLinks: {
            website: "https://demobistro.example",
            instagram: "https://instagram.com/demobistro",
            facebook: "https://facebook.com/demobistro",
            whatsapp: "https://wa.me/8801700000000",
          },
          timezone: "Asia/Dhaka",
          currency: "USD",
          taxRateBps: 825,
          serviceChargeBps: 0,
          acceptingOrders: true,
          etaOverrideMinutes: 25,
          deliveryEnabled: true,
          deliveryFeeMinor: 300,
          deliveryFreeAboveMinor: 3000,
          deliveryMinOrderMinor: 1000,
          deliveryEtaMinutes: 30,
          status: "active",
        },
      })

      const riverside = await tx.branch.create({
        data: {
          id: "demo-branch-riverside",
          organizationId: organization.id,
          name: "Demo Bistro — Riverside",
          description: "A smaller riverside room focused on dinner service.",
          address: "48 Embankment Road, Dhaka 1205, Bangladesh",
          phone: "+8801700000009",
          email: "riverside@demobistro.example",
          timezone: "Asia/Dhaka",
          currency: "USD",
          taxRateBps: 500,
          serviceChargeBps: 0,
          acceptingOrders: true,
          etaOverrideMinutes: 20,
          deliveryEnabled: true,
          deliveryFeeMinor: 200,
          deliveryFreeAboveMinor: 2500,
          deliveryMinOrderMinor: 800,
          deliveryEtaMinutes: 25,
          status: "active",
        },
      })

      // 3. Menu
      for (const category of menu) {
        await tx.menuCategory.create({
          data: {
            id: category.id,
            organizationId: organization.id,
            name: category.name,
            slug: category.slug,
            position: category.position,
            active: true,
          },
        })

        for (const [index, item] of category.items.entries()) {
          await tx.menuItem.create({
            data: {
              id: item.id,
              organizationId: organization.id,
              categoryId: category.id,
              name: item.name,
              description: item.description,
              priceMinor: item.priceMinor,
              station: item.station,
              imageUrl: null,
              available: item.available ?? true,
              featured: item.featured ?? false,
              soldOutUntil: item.soldOutUntil ?? null,
              position: index + 1,
              modifiers: item.modifiers ?? [],
            },
          })
        }
      }

      // 4. Floor
      for (const [index, table] of tables.entries()) {
        await tx.table.create({
          data: {
            id: table.id,
            organizationId: organization.id,
            branchId: branch.id,
            label: table.label,
            zone: table.zone,
            seats: table.seats,
            status: table.status,
            position: index + 1,
          },
        })
      }

      const sessions = await Promise.all([
        tx.tableSession.create({
          data: {
            id: "demo-session-3",
            organizationId: organization.id,
            tableId: "demo-table-3",
            status: "open",
            guestCount: 2,
            openedAt: minutesAgo(12),
            openedById: userIdByKey.get("waiter")!,
          },
        }),
        tx.tableSession.create({
          data: {
            id: "demo-session-4",
            organizationId: organization.id,
            tableId: "demo-table-4",
            status: "open",
            guestCount: 4,
            openedAt: minutesAgo(26),
            openedById: userIdByKey.get("waiter")!,
          },
        }),
        tx.tableSession.create({
          data: {
            id: "demo-session-5",
            organizationId: organization.id,
            tableId: "demo-table-5",
            status: "open",
            guestCount: 2,
            openedAt: minutesAgo(42),
            openedById: userIdByKey.get("waiter")!,
          },
        }),
      ])

      // 5. Customers
      const customers = await Promise.all([
        tx.customer.create({
          data: {
            id: "demo-customer-ayesha",
            organizationId: organization.id,
            name: "Ayesha Rahman",
            phone: "+8801700000001",
            email: "ayesha@example.com",
            visitorId: "demo-visitor-ayesha",
            totalSpentMinor: 48200,
            visitCount: 6,
            lastVisitAt: minutesAgo(12),
          },
        }),
        tx.customer.create({
          data: {
            id: "demo-customer-daniel",
            organizationId: organization.id,
            name: "Daniel Chen",
            phone: "+8801700000002",
            email: "daniel@example.com",
            visitorId: "demo-visitor-daniel",
            totalSpentMinor: 31550,
            visitCount: 3,
            lastVisitAt: minutesAgo(26),
          },
        }),
        tx.customer.create({
          data: {
            id: "demo-customer-priya",
            organizationId: organization.id,
            name: "Priya Nair",
            phone: "+8801700000003",
            visitorId: "demo-visitor-priya",
            totalSpentMinor: 12700,
            visitCount: 2,
            lastVisitAt: minutesAgo(42),
          },
        }),
      ])

      // 6. Orders. Totals always come from priceOrder(), so they match the
      //    seeded prices and the branch tax rate exactly.
      type SeedLine = {
        menuItemId: string
        quantity: number
        status: "pending" | "preparing" | "ready" | "served"
        notes?: string
        startedAt?: Date
        readyAt?: Date
        servedAt?: Date
      }

      const createDemoOrder = async (input: {
        id: string
        publicReference: string
        status: "submitted" | "preparing" | "ready" | "completed"
        channel: "dine_in" | "takeaway" | "delivery"
        tableSessionId: string | null
        customerId: string | null
        guestName: string
        guestPhone?: string
        note?: string
        paymentStatus: "unpaid" | "paid"
        placedAt: Date
        acceptedAt?: Date
        readyAt?: Date
        servedAt?: Date
        completedAt?: Date
        token: string
        deliveryAddress?: Prisma.InputJsonValue
        deliveryInstructions?: string
        deliveryStatus?: "pending" | "assigned" | "out_for_delivery" | "delivered"
        deliveryAssigneeName?: string
        deliveryAssignedAt?: Date
        deliveryOutForDeliveryAt?: Date
        deliveryDeliveredAt?: Date
        branchOverride?: typeof branch
        lines: SeedLine[]
      }) => {
        const lines = input.lines.map(
          (line): PricedLineInput => {
            const item = menuById.get(line.menuItemId)!
            return {
              menuItemId: item.id,
              name: item.name,
              station: item.station,
              unitPriceMinor: item.priceMinor,
              quantity: line.quantity,
              notes: line.notes,
            }
          },
        )
        const subtotalMinor = lines.reduce(
          (sum, line) => sum + line.unitPriceMinor * line.quantity,
          0,
        )
        const targetBranch = input.branchOverride ?? branch
        const deliveryFeeMinor =
          input.channel === "delivery"
            ? targetBranch.deliveryFreeAboveMinor !== null &&
              subtotalMinor >= targetBranch.deliveryFreeAboveMinor
              ? 0
              : targetBranch.deliveryFeeMinor
            : 0
        const priced = priceOrder(
          lines,
          {
            taxRateBps: targetBranch.taxRateBps,
            serviceChargeBps: targetBranch.serviceChargeBps,
          },
          0,
          0,
          deliveryFeeMinor,
        )

        const order = await tx.order.create({
          data: {
            id: input.id,
            organizationId: organization.id,
            branchId: targetBranch.id,
            publicReference: input.publicReference,
            channel: input.channel,
            status: input.status,
            paymentStatus: input.paymentStatus,
            tableSessionId: input.tableSessionId,
            customerId: input.customerId,
            guestName: input.guestName,
            guestPhone: input.guestPhone,
            guestTokenHash: hashGuestToken(input.token),
            note: input.note,
            subtotalMinor: priced.subtotalMinor,
            taxMinor: priced.taxMinor,
            serviceChargeMinor: priced.serviceChargeMinor,
            discountMinor: 0,
            tipMinor: 0,
            deliveryFeeMinor,
            totalMinor: priced.totalMinor,
            currency: "USD",
            deliveryAddress: input.deliveryAddress,
            deliveryInstructions: input.deliveryInstructions,
            deliveryStatus: input.deliveryStatus,
            deliveryAssigneeName: input.deliveryAssigneeName,
            deliveryAssignedAt: input.deliveryAssignedAt,
            deliveryOutForDeliveryAt: input.deliveryOutForDeliveryAt,
            deliveryDeliveredAt: input.deliveryDeliveredAt,
            placedAt: input.placedAt,
            acceptedAt: input.acceptedAt,
            readyAt: input.readyAt,
            servedAt: input.servedAt,
            completedAt: input.completedAt,
            createdAt: input.placedAt,
            items: {
              create: priced.lines.map((line, index) => {
                const seedLine = input.lines[index]!
                return {
                  id: `${input.id}-item-${index + 1}`,
                  organizationId: organization.id,
                  menuItemId: line.menuItemId,
                  nameSnapshot: line.nameSnapshot,
                  unitPriceMinor: line.unitPriceMinor,
                  quantity: line.quantity,
                  lineSubtotalMinor: line.lineSubtotalMinor,
                  lineTaxMinor: line.lineTaxMinor,
                  lineTotalMinor: line.lineTotalMinor,
                  status: seedLine.status,
                  station: line.station,
                  notes: seedLine.notes,
                  startedAt: seedLine.startedAt,
                  readyAt: seedLine.readyAt,
                  servedAt: seedLine.servedAt,
                }
              }),
            },
          },
        })

        return { order, totals: priced }
      }

      const submitted = await createDemoOrder({
        id: "demo-order-submitted",
        publicReference: "ORD-DEMO01",
        status: "submitted",
        channel: "dine_in",
        tableSessionId: sessions[0]!.id,
        customerId: customers[0]!.id,
        guestName: "Ayesha Rahman",
        guestPhone: "+8801700000001",
        note: "No chilli on the avocado toast, please.",
        paymentStatus: "unpaid",
        placedAt: minutesAgo(4),
        token: "demo-tracking-token-submitted",
        lines: [
          { menuItemId: "demo-item-avocado-toast", quantity: 2, status: "pending", notes: "No chilli" },
          { menuItemId: "demo-item-flat-white", quantity: 2, status: "pending" },
        ],
      })

      const preparing = await createDemoOrder({
        id: "demo-order-preparing",
        publicReference: "ORD-DEMO02",
        status: "preparing",
        channel: "dine_in",
        tableSessionId: sessions[1]!.id,
        customerId: customers[1]!.id,
        guestName: "Daniel Chen",
        guestPhone: "+8801700000002",
        paymentStatus: "unpaid",
        placedAt: minutesAgo(22),
        acceptedAt: minutesAgo(20),
        token: "demo-tracking-token-preparing",
        lines: [
          {
            menuItemId: "demo-item-ribeye",
            quantity: 1,
            status: "preparing",
            notes: "Medium rare",
            startedAt: minutesAgo(15),
          },
          {
            menuItemId: "demo-item-truffle-fries",
            quantity: 1,
            status: "preparing",
            startedAt: minutesAgo(15),
          },
          { menuItemId: "demo-item-iced-lemon-tea", quantity: 2, status: "pending" },
        ],
      })

      const ready = await createDemoOrder({
        id: "demo-order-ready",
        publicReference: "ORD-DEMO03",
        status: "ready",
        channel: "dine_in",
        tableSessionId: sessions[2]!.id,
        customerId: customers[2]!.id,
        guestName: "Priya Nair",
        guestPhone: "+8801700000003",
        paymentStatus: "unpaid",
        placedAt: minutesAgo(38),
        acceptedAt: minutesAgo(36),
        readyAt: minutesAgo(5),
        token: "demo-tracking-token-ready",
        lines: [
          {
            menuItemId: "demo-item-pizza",
            quantity: 1,
            status: "ready",
            startedAt: minutesAgo(21),
            readyAt: minutesAgo(5),
          },
          {
            menuItemId: "demo-item-wings",
            quantity: 1,
            status: "ready",
            notes: "Hot",
            startedAt: minutesAgo(21),
            readyAt: minutesAgo(5),
          },
          {
            menuItemId: "demo-item-sorbet",
            quantity: 1,
            status: "ready",
            startedAt: minutesAgo(8),
            readyAt: minutesAgo(5),
          },
        ],
      })

      const delivery = await createDemoOrder({
        id: "demo-order-delivery",
        publicReference: "ORD-DEMO08",
        status: "ready",
        channel: "delivery",
        tableSessionId: null,
        customerId: customers[1]!.id,
        guestName: "Daniel Chen",
        guestPhone: "+8801700000002",
        note: "Leave at the gate if nobody answers.",
        paymentStatus: "unpaid",
        placedAt: minutesAgo(32),
        acceptedAt: minutesAgo(30),
        readyAt: minutesAgo(7),
        token: "demo-tracking-token-delivery",
        deliveryAddress: {
          line1: "House 24, Road 7",
          area: "Dhanmondi",
          city: "Dhaka",
          postcode: "1205",
          landmark: "Blue gate opposite the pharmacy",
        },
        deliveryInstructions: "Call on arrival.",
        deliveryStatus: "out_for_delivery",
        deliveryAssigneeName: "Rafiq",
        deliveryAssignedAt: minutesAgo(9),
        deliveryOutForDeliveryAt: minutesAgo(4),
        lines: [
          {
            menuItemId: "demo-item-burger",
            quantity: 1,
            status: "ready",
            startedAt: minutesAgo(18),
            readyAt: minutesAgo(7),
          },
          {
            menuItemId: "demo-item-truffle-fries",
            quantity: 1,
            status: "ready",
            startedAt: minutesAgo(18),
            readyAt: minutesAgo(7),
          },
        ],
      })

      const completed = await createDemoOrder({
        id: "demo-order-completed",
        publicReference: "ORD-DEMO04",
        status: "completed",
        channel: "takeaway",
        tableSessionId: null,
        customerId: null,
        guestName: "Walk-in Guest",
        paymentStatus: "paid",
        placedAt: minutesAgo(130),
        acceptedAt: minutesAgo(128),
        readyAt: minutesAgo(100),
        servedAt: minutesAgo(95),
        completedAt: minutesAgo(90),
        token: "demo-tracking-token-completed",
        lines: [
          {
            menuItemId: "demo-item-burger",
            quantity: 1,
            status: "served",
            startedAt: minutesAgo(120),
            readyAt: minutesAgo(102),
            servedAt: minutesAgo(96),
          },
          {
            menuItemId: "demo-item-truffle-fries",
            quantity: 1,
            status: "served",
            startedAt: minutesAgo(120),
            readyAt: minutesAgo(102),
            servedAt: minutesAgo(96),
          },
          {
            menuItemId: "demo-item-lava-cake",
            quantity: 1,
            status: "served",
            startedAt: minutesAgo(120),
            readyAt: minutesAgo(102),
            servedAt: minutesAgo(96),
          },
        ],
      })

      await tx.payment.create({
        data: {
          id: "demo-payment-1",
          organizationId: organization.id,
          orderId: completed.order.id,
          type: "payment",
          method: "card",
          amountMinor: completed.totals.totalMinor,
          status: "captured",
          reference: "DEMO-PAY-0001",
          createdById: userIdByKey.get("waiter")!,
          createdAt: minutesAgo(92),
        },
      })

      // 6b. Past completed visits for the demo customers, so the profile,
      //     loyalty and reorder screens have real server history.
      const ayeshaPastOne = await createDemoOrder({
        id: "demo-order-ayesha-past-1",
        publicReference: "ORD-DEMO05",
        status: "completed",
        channel: "takeaway",
        tableSessionId: null,
        customerId: customers[0]!.id,
        guestName: "Ayesha Rahman",
        guestPhone: "+8801700000001",
        paymentStatus: "paid",
        placedAt: daysAgo(3),
        acceptedAt: daysAgo(3),
        readyAt: daysAgo(3),
        servedAt: daysAgo(3),
        completedAt: daysAgo(3),
        token: "demo-tracking-token-ayesha-1",
        lines: [
          {
            menuItemId: "demo-item-salmon",
            quantity: 2,
            status: "served",
            startedAt: daysAgo(3),
            readyAt: daysAgo(3),
            servedAt: daysAgo(3),
          },
          {
            menuItemId: "demo-item-cheesecake",
            quantity: 1,
            status: "served",
            startedAt: daysAgo(3),
            readyAt: daysAgo(3),
            servedAt: daysAgo(3),
          },
        ],
      })

      const ayeshaPastTwo = await createDemoOrder({
        id: "demo-order-ayesha-past-2",
        publicReference: "ORD-DEMO06",
        status: "completed",
        channel: "dine_in",
        tableSessionId: null,
        customerId: customers[0]!.id,
        guestName: "Ayesha Rahman",
        guestPhone: "+8801700000001",
        paymentStatus: "paid",
        placedAt: daysAgo(11),
        acceptedAt: daysAgo(11),
        readyAt: daysAgo(11),
        servedAt: daysAgo(11),
        completedAt: daysAgo(11),
        token: "demo-tracking-token-ayesha-2",
        lines: [
          {
            menuItemId: "demo-item-risotto",
            quantity: 1,
            status: "served",
            startedAt: daysAgo(11),
            readyAt: daysAgo(11),
            servedAt: daysAgo(11),
          },
          {
            menuItemId: "demo-item-masala-chai",
            quantity: 2,
            status: "served",
            startedAt: daysAgo(11),
            readyAt: daysAgo(11),
            servedAt: daysAgo(11),
          },
        ],
      })

      const danielPast = await createDemoOrder({
        id: "demo-order-daniel-past-1",
        publicReference: "ORD-DEMO07",
        status: "completed",
        channel: "takeaway",
        tableSessionId: null,
        customerId: customers[1]!.id,
        guestName: "Daniel Chen",
        guestPhone: "+8801700000002",
        paymentStatus: "paid",
        placedAt: daysAgo(6),
        acceptedAt: daysAgo(6),
        readyAt: daysAgo(6),
        servedAt: daysAgo(6),
        completedAt: daysAgo(6),
        token: "demo-tracking-token-daniel-1",
        lines: [
          {
            menuItemId: "demo-item-burger",
            quantity: 1,
            status: "served",
            startedAt: daysAgo(6),
            readyAt: daysAgo(6),
            servedAt: daysAgo(6),
          },
          {
            menuItemId: "demo-item-lava-cake",
            quantity: 1,
            status: "served",
            startedAt: daysAgo(6),
            readyAt: daysAgo(6),
            servedAt: daysAgo(6),
          },
        ],
      })

      // 6b. Riverside branch history so the branch comparison screen has
      //     more than one row. One order sits in the previous 30-day window
      //     so period-over-period deltas are populated too.
      const riversideTakeaway = await createDemoOrder({
        id: "demo-order-riverside-1",
        publicReference: "ORD-DEMO09",
        status: "completed",
        channel: "takeaway",
        tableSessionId: null,
        customerId: null,
        guestName: "Riverside Walker",
        paymentStatus: "paid",
        placedAt: daysAgo(2),
        acceptedAt: daysAgo(2),
        readyAt: daysAgo(2),
        servedAt: daysAgo(2),
        completedAt: daysAgo(2),
        token: "demo-tracking-token-riverside-1",
        branchOverride: riverside,
        lines: [
          {
            menuItemId: "demo-item-burger",
            quantity: 2,
            status: "served",
            startedAt: daysAgo(2),
            readyAt: daysAgo(2),
            servedAt: daysAgo(2),
          },
          {
            menuItemId: "demo-item-masala-chai",
            quantity: 2,
            status: "served",
            startedAt: daysAgo(2),
            readyAt: daysAgo(2),
            servedAt: daysAgo(2),
          },
        ],
      })

      const riversideDelivery = await createDemoOrder({
        id: "demo-order-riverside-2",
        publicReference: "ORD-DEMO10",
        status: "completed",
        channel: "delivery",
        tableSessionId: null,
        customerId: null,
        guestName: "Nadia Islam",
        guestPhone: "+8801700000010",
        paymentStatus: "paid",
        placedAt: daysAgo(7),
        acceptedAt: daysAgo(7),
        readyAt: daysAgo(7),
        servedAt: daysAgo(7),
        completedAt: daysAgo(7),
        token: "demo-tracking-token-riverside-2",
        branchOverride: riverside,
        deliveryAddress: {
          line1: "House 9, Road 12",
          area: "Dhanmondi",
          city: "Dhaka",
          postcode: "1209",
        },
        deliveryStatus: "delivered",
        deliveryAssigneeName: "Rafiq",
        deliveryAssignedAt: daysAgo(7),
        deliveryOutForDeliveryAt: daysAgo(7),
        deliveryDeliveredAt: daysAgo(7),
        lines: [
          {
            menuItemId: "demo-item-salmon",
            quantity: 1,
            status: "served",
            startedAt: daysAgo(7),
            readyAt: daysAgo(7),
            servedAt: daysAgo(7),
          },
          {
            menuItemId: "demo-item-cheesecake",
            quantity: 1,
            status: "served",
            startedAt: daysAgo(7),
            readyAt: daysAgo(7),
            servedAt: daysAgo(7),
          },
        ],
      })

      const riversidePast = await createDemoOrder({
        id: "demo-order-riverside-3",
        publicReference: "ORD-DEMO11",
        status: "completed",
        channel: "dine_in",
        tableSessionId: null,
        customerId: null,
        guestName: "Weekend Table",
        paymentStatus: "paid",
        placedAt: daysAgo(35),
        acceptedAt: daysAgo(35),
        readyAt: daysAgo(35),
        servedAt: daysAgo(35),
        completedAt: daysAgo(35),
        token: "demo-tracking-token-riverside-3",
        branchOverride: riverside,
        lines: [
          {
            menuItemId: "demo-item-pizza",
            quantity: 1,
            status: "served",
            startedAt: daysAgo(35),
            readyAt: daysAgo(35),
            servedAt: daysAgo(35),
          },
          {
            menuItemId: "demo-item-iced-lemon-tea",
            quantity: 2,
            status: "served",
            startedAt: daysAgo(35),
            readyAt: daysAgo(35),
            servedAt: daysAgo(35),
          },
        ],
      })

      await tx.payment.createMany({
        data: [
          {
            id: "demo-payment-riverside-1",
            organizationId: organization.id,
            orderId: riversideTakeaway.order.id,
            type: "payment",
            method: "card",
            amountMinor: riversideTakeaway.totals.totalMinor,
            status: "captured",
            reference: "DEMO-PAY-RS-0001",
            createdById: userIdByKey.get("waiter")!,
            createdAt: daysAgo(2),
          },
          {
            id: "demo-payment-riverside-2",
            organizationId: organization.id,
            orderId: riversideDelivery.order.id,
            type: "payment",
            method: "cash",
            amountMinor: riversideDelivery.totals.totalMinor,
            status: "captured",
            reference: "DEMO-PAY-RS-0002",
            createdById: userIdByKey.get("waiter")!,
            createdAt: daysAgo(7),
          },
          {
            id: "demo-payment-riverside-3",
            organizationId: organization.id,
            orderId: riversidePast.order.id,
            type: "payment",
            method: "card",
            amountMinor: riversidePast.totals.totalMinor,
            status: "captured",
            reference: "DEMO-PAY-RS-0003",
            createdById: userIdByKey.get("waiter")!,
            createdAt: daysAgo(35),
          },
        ],
      })

      // 6c. Loyalty ledger: one stamp per completed order plus one demo bonus
      //     so Ayesha sits at 4/5 and the progress UI has something to show.
      await tx.loyaltyEntry.createMany({
        data: [
          {
            id: "demo-loyalty-ayesha-order-1",
            organizationId: organization.id,
            customerId: customers[0]!.id,
            orderId: ayeshaPastOne.order.id,
            stampsDelta: 1,
            reason: "order_completed",
            createdAt: daysAgo(3),
          },
          {
            id: "demo-loyalty-ayesha-order-2",
            organizationId: organization.id,
            customerId: customers[0]!.id,
            orderId: ayeshaPastTwo.order.id,
            stampsDelta: 1,
            reason: "order_completed",
            createdAt: daysAgo(11),
          },
          {
            id: "demo-loyalty-ayesha-bonus",
            organizationId: organization.id,
            customerId: customers[0]!.id,
            orderId: null,
            stampsDelta: 2,
            reason: "seed_bonus",
            createdAt: daysAgo(1),
          },
          {
            id: "demo-loyalty-daniel-order-1",
            organizationId: organization.id,
            customerId: customers[1]!.id,
            orderId: danielPast.order.id,
            stampsDelta: 1,
            reason: "order_completed",
            createdAt: daysAgo(6),
          },
        ],
      })

      // 6d. Reviews: three visible testimonials and one hidden for moderation.
      await tx.review.createMany({
        data: [
          {
            id: "demo-review-1",
            organizationId: organization.id,
            branchId: branch.id,
            orderId: completed.order.id,
            customerId: null,
            visitorId: null,
            rating: 5,
            text: "Walked in for a quick takeaway and the burger was still hot. Great value.",
            status: "visible",
            createdAt: minutesAgo(88),
          },
          {
            id: "demo-review-2",
            organizationId: organization.id,
            branchId: branch.id,
            orderId: ayeshaPastOne.order.id,
            customerId: customers[0]!.id,
            visitorId: customers[0]!.visitorId,
            rating: 5,
            text: "The salmon and cheesecake were excellent. Service was quick and friendly.",
            status: "visible",
            createdAt: daysAgo(2),
          },
          {
            id: "demo-review-3",
            organizationId: organization.id,
            branchId: branch.id,
            orderId: ayeshaPastTwo.order.id,
            customerId: customers[0]!.id,
            visitorId: customers[0]!.visitorId,
            rating: 4,
            text: "Lovely risotto and chai. Will order again.",
            status: "visible",
            createdAt: daysAgo(8),
          },
          {
            id: "demo-review-4",
            organizationId: organization.id,
            branchId: branch.id,
            orderId: danielPast.order.id,
            customerId: customers[1]!.id,
            visitorId: customers[1]!.visitorId,
            rating: 2,
            text: "Waited longer than expected and the fries were cold.",
            status: "hidden",
            createdAt: daysAgo(4),
          },
        ],
      })

      // 7. An active promo code for the storefront.
      await tx.offer.create({
        data: {
          id: "demo-offer-welcome",
          organizationId: organization.id,
          code: "WELCOME10",
          title: "Welcome — 10% off",
          description: "Ten percent off for first-time guests.",
          type: "percent",
          value: 10,
          minOrderMinor: 1000,
          startsAt: daysFromNow(-7),
          endsAt: daysFromNow(30),
          active: true,
          maxRedemptions: 100,
        },
      })

      return {
        users: demoUsers.length,
        categories: menu.length,
        items: menu.reduce((sum, category) => sum + category.items.length, 0),
        tables: tables.length,
        customers: customers.length,
        orders: [
          submitted,
          preparing,
          ready,
          completed,
          delivery,
          ayeshaPastOne,
          ayeshaPastTwo,
          danielPast,
          riversideTakeaway,
          riversideDelivery,
          riversidePast,
        ].length,
        reviews: 4,
        loyaltyEntries: 4,
        branches: 2,
        branch: branch.name,
      }
    },
    { timeout: 30_000, maxWait: 10_000 },
  )

  const rootDomain = (process.env.ROOT_DOMAIN ?? "localhost:3000").replace(/\/+$/, "")
  console.log("Demo data ready.")
  console.log(
    `  ${counts.users} staff users, ${counts.categories} categories, ${counts.items} menu items, ` +
      `${counts.tables} tables, ${counts.customers} customers, ${counts.orders} orders, ` +
      `${counts.reviews} reviews, ${counts.loyaltyEntries} loyalty entries`,
  )
  console.log(`  Storefront: http://${DEMO_SLUG}.${rootDomain}/`)
  console.log(`  Staff login: http://${DEMO_SLUG}.${rootDomain}/login`)
}

main()
  .catch((error) => {
    console.error("Seed failed:", error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
