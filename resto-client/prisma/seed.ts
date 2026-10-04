/**
 * Database seed script.
 *
 *   pnpm db:seed
 *
 * Creates a fully populated demo restaurant:
 *  - 1 organization, 1 branch with hours
 *  - 2 floors, 12 tables
 *  - 3 entry points
 *  - 1 menu with 5 categories, ~30 items matching the existing storefront UI
 *  - 4 modifier groups, 12 modifier options
 *  - 4 allergens
 *  - 3 customers (with phones + emails), loyalty accounts
 *  - 2 active offers
 *  - 10 ingredients, 4 suppliers, 2 POs (1 partially received), sample recipes
 *  - 5 employees, 4 roles, 6 shifts for today
 *  - 5 demo sign-ins (owner / manager / chef / server / cashier) as real
 *    Better Auth users, so the credentials published on /docs work
 *  - 1 open cash drawer
 *  - sample audit log entries
 *  - 1 visitor + visit (for guest-flow testing)
 *
 *  The script is idempotent at the data-shape level (safe to re-run), but
 *  it will accumulate additional rows each time. Run pnpm db:reset first if
 *  you want a clean state.
 */
import { randomUUID } from "node:crypto"

import { PrismaClient } from "@prisma/client"
import { hashPassword } from "better-auth/crypto"

const prisma = new PrismaClient()

/** Password shared by every demo account published on /docs. */
const DEMO_PASSWORD = "demo-password-123"

const ALLERGEN_CODES = ["gluten", "dairy", "nuts", "shellfish"]
const ROLES = [
  { name: "Manager", description: "Branch manager", permissions: ["orders.*", "menu.*", "staff.*"] },
  { name: "Chef", description: "Kitchen lead", permissions: ["kitchen.*", "menu.view"] },
  { name: "Server", description: "Front-of-house", permissions: ["orders.view", "orders.update"] },
  { name: "Cashier", description: "POS + payments", permissions: ["orders.view", "payments.*"] },
]

async function seed() {
  console.log("🌱 Seeding database...")

  // ─── TENANCY ───
  const org = await prisma.organization.upsert({
    where: { slug: "saffron-salt" },
    update: {},
    create: {
      slug: "saffron-salt",
      name: "Saffron & Salt",
      legalName: "Saffron & Salt LLC",
      status: "active",
    },
  })

  const branch = await prisma.branch.upsert({
    where: { organizationId_slug: { slug: "downtown", organizationId: org.id } },
    update: {},
    create: {
      organizationId: org.id,
      name: "Downtown",
      slug: "downtown",
      address: "123 Market St",
      city: "San Francisco",
      region: "CA",
      country: "US",
      postalCode: "94103",
      phone: "+1-415-555-0100",
      email: "downtown@saffronandsalt.test",
      timezone: "America/Los_Angeles",
      currency: "USD",
      taxRateBps: 800,
      serviceChargeBps: 1000,
      openStatus: "open",
    },
  })

  // Branch hours (every day 11am-11pm)
  // dayOfWeek: 0=Sunday, 1=Monday, ..., 6=Saturday
  for (let dow = 0; dow <= 6; dow++) {
    await prisma.branchHours.upsert({
      where: { branchId_dayOfWeek: { branchId: branch.id, dayOfWeek: dow } },
      update: {},
      create: {
        branchId: branch.id,
        dayOfWeek: dow,
        openTime: "11:00",
        closeTime: "23:00",
        isClosed: false,
      },
    })
  }

  // ─── FLOORS & TABLES ───
  const mainHall = await prisma.floor.upsert({
    where: { id: "seed-floor-main-hall" },
    update: {},
    create: { id: "seed-floor-main-hall", branchId: branch.id, name: "Main Hall", position: 0 },
  })
  const patio = await prisma.floor.upsert({
    where: { id: "seed-floor-patio" },
    update: {},
    create: { id: "seed-floor-patio", branchId: branch.id, name: "Patio", position: 1 },
  })

  const tables = [
    { floorId: mainHall.id, label: "M1", capacity: 2 },
    { floorId: mainHall.id, label: "M2", capacity: 2 },
    { floorId: mainHall.id, label: "M3", capacity: 4 },
    { floorId: mainHall.id, label: "M4", capacity: 4 },
    { floorId: mainHall.id, label: "M5", capacity: 6 },
    { floorId: mainHall.id, label: "M6", capacity: 6 },
    { floorId: mainHall.id, label: "M7", capacity: 4 },
    { floorId: mainHall.id, label: "M8", capacity: 2 },
    { floorId: patio.id, label: "P1", capacity: 2 },
    { floorId: patio.id, label: "P2", capacity: 4 },
    { floorId: patio.id, label: "P3", capacity: 4 },
    { floorId: patio.id, label: "P4", capacity: 6 },
  ]
  for (const t of tables) {
    await prisma.table.upsert({
      where: { branchId_label: { branchId: branch.id, label: t.label } },
      update: {},
      create: { ...t, branchId: branch.id, tableStatus: "available", status: "active" },
    })
  }

  // Entry points — delete + recreate with unique tokens
  await prisma.entryPoint.deleteMany({ where: { branchId: branch.id } })
  const someTables = await prisma.table.findMany({ where: { floorId: mainHall.id }, take: 3 })
  for (const t of someTables) {
    const rand = Math.random().toString(36).slice(2, 10)
    await prisma.entryPoint.create({
      data: {
        branchId: branch.id,
        type: "qr",
        publicToken: `qrs-${rand}-${t.id}`.slice(0, 32),
        tableId: t.id,
        status: "active",
      },
    })
  }

  // ─── MENU ───
  const menu = await prisma.menu.upsert({
    where: { branchId_name_locale_orderingMode: { branchId: branch.id, name: "Main Menu", locale: "en", orderingMode: "all" } },
    update: {},
    create: {
      branchId: branch.id,
      name: "Main Menu",
      locale: "en",
      orderingMode: "all",
      status: "active",
      isDefault: true,
    },
  })

  // Categories
  const categoryDefs = [
    { name: "Starters", slug: "starters", position: 0 },
    { name: "Mains", slug: "mains", position: 1 },
    { name: "Pasta", slug: "pasta", position: 2 },
    { name: "Desserts", slug: "desserts", position: 3 },
    { name: "Drinks", slug: "drinks", position: 4 },
  ]
  const cats: Record<string, string> = {}
  for (const c of categoryDefs) {
    const cat = await prisma.category.upsert({
      where: { menuId_slug: { menuId: menu.id, slug: c.slug } },
      update: {},
      create: { ...c, menuId: menu.id, visibility: "visible" },
    })
    cats[c.slug] = cat.id
  }

  // Allergens
  const allergens: Record<string, string> = {}
  for (const code of ALLERGEN_CODES) {
    const a = await prisma.allergen.upsert({
      where: { code },
      update: {},
      create: { code, name: code.charAt(0).toUpperCase() + code.slice(1), severity: code === "nuts" ? "danger" : "warning" },
    })
    allergens[code] = a.id
  }

  // Modifier groups
  const cookingPref = await prisma.modifierGroup.create({
    data: {
      name: "Cooking preference",
      description: "How would you like it cooked?",
      minSelect: 1,
      maxSelect: 1,
      isRequired: true,
      repeatBehavior: "none",
      options: {
        create: [
          { name: "Rare", priceDelta: 0, isDefault: false, isAvailable: true, position: 0 },
          { name: "Medium Rare", priceDelta: 0, isDefault: false, isAvailable: true, position: 1 },
          { name: "Medium", priceDelta: 0, isDefault: true, isAvailable: true, position: 2 },
          { name: "Medium Well", priceDelta: 0, isDefault: false, isAvailable: true, position: 3 },
          { name: "Well Done", priceDelta: 0, isDefault: false, isAvailable: true, position: 4 },
        ],
      },
    },
  })

  const addOns = await prisma.modifierGroup.create({
    data: {
      name: "Add-ons",
      description: "Customize your dish",
      minSelect: 0,
      maxSelect: 3,
      isRequired: false,
      repeatBehavior: "per_item",
      options: {
        create: [
          { name: "Extra cheese", priceDelta: 200, isDefault: false, isAvailable: true, position: 0 },
          { name: "Bacon", priceDelta: 300, isDefault: false, isAvailable: true, position: 1 },
          { name: "Avocado", priceDelta: 250, isDefault: false, isAvailable: true, position: 2 },
          { name: "Fried egg", priceDelta: 150, isDefault: false, isAvailable: true, position: 3 },
        ],
      },
    },
  })

  const sizeGroup = await prisma.modifierGroup.create({
    data: {
      name: "Size",
      description: "Choose a size",
      minSelect: 1,
      maxSelect: 1,
      isRequired: true,
      repeatBehavior: "none",
      options: {
        create: [
          { name: "Small", priceDelta: 0, isDefault: false, isAvailable: true, position: 0 },
          { name: "Medium", priceDelta: 200, isDefault: true, isAvailable: true, position: 1 },
          { name: "Large", priceDelta: 400, isDefault: false, isAvailable: true, position: 2 },
        ],
      },
    },
  })

  // Menu items
  type ItemDef = { sku: string; name: string; description?: string; basePrice: number; categorySlug: string; allergens?: string[]; modifierGroupIds?: string[]; imageUrl?: string; prepMinutes?: number; station?: string; isFeatured?: boolean; isPopular?: boolean }
  const itemDefs: ItemDef[] = [
    { sku: "ST-001", name: "Bruschetta", description: "Toasted bread with fresh tomato, basil, garlic", basePrice: 850, categorySlug: "starters", allergens: ["gluten"], prepMinutes: 8, station: "cold" },
    { sku: "ST-002", name: "Calamari", description: "Crispy fried calamari with lemon aioli", basePrice: 1200, categorySlug: "starters", allergens: ["gluten", "shellfish"], prepMinutes: 10, station: "kitchen", isPopular: true },
    { sku: "ST-003", name: "Caesar Salad", description: "Romaine, parmesan, croutons, anchovy dressing", basePrice: 950, categorySlug: "starters", allergens: ["dairy", "gluten"], prepMinutes: 6, station: "cold" },
    { sku: "ST-004", name: "Soup of the Day", description: "Ask your server", basePrice: 700, categorySlug: "starters", prepMinutes: 4, station: "kitchen" },

    { sku: "MN-001", name: "Classic Burger", description: "House blend patty, cheddar, lettuce, tomato, brioche bun", basePrice: 1450, categorySlug: "mains", allergens: ["gluten", "dairy"], modifierGroupIds: [cookingPref.id, addOns.id], prepMinutes: 14, station: "grill", isFeatured: true, isPopular: true },
    { sku: "MN-002", name: "Grilled Salmon", description: "Atlantic salmon, lemon-butter sauce, seasonal vegetables", basePrice: 2400, categorySlug: "mains", prepMinutes: 18, station: "grill", isFeatured: true },
    { sku: "MN-003", name: "Steak Frites", description: "8oz sirloin, herb butter, hand-cut fries", basePrice: 2800, categorySlug: "mains", modifierGroupIds: [cookingPref.id], prepMinutes: 20, station: "grill", isFeatured: true },
    { sku: "MN-004", name: "Roast Chicken", description: "Half free-range chicken, rosemary jus, mashed potato", basePrice: 1900, categorySlug: "mains", prepMinutes: 22, station: "kitchen" },
    { sku: "MN-005", name: "Fish & Chips", description: "Beer-battered cod, tartar sauce, mushy peas", basePrice: 1650, categorySlug: "mains", allergens: ["gluten"], prepMinutes: 16, station: "kitchen" },
    { sku: "MN-006", name: "Veggie Bowl", description: "Quinoa, roasted veg, tahini, pomegranate", basePrice: 1450, categorySlug: "mains", prepMinutes: 12, station: "cold", isPopular: true },
    { sku: "MN-007", name: "Lamb Shank", description: "Slow-braised 5h, mint pesto, creamy mash", basePrice: 2600, categorySlug: "mains", allergens: ["dairy"], prepMinutes: 12, station: "kitchen" },

    { sku: "PA-001", name: "Spaghetti Carbonara", description: "Guanciale, pecorino, egg yolk, black pepper", basePrice: 1600, categorySlug: "pasta", allergens: ["gluten", "dairy", "gluten"], prepMinutes: 12, station: "kitchen", isPopular: true },
    { sku: "PA-002", name: "Penne Arrabbiata", description: "Tomato, garlic, chili, olive oil", basePrice: 1400, categorySlug: "pasta", allergens: ["gluten"], prepMinutes: 10, station: "kitchen" },
    { sku: "PA-003", name: "Truffle Pasta", description: "House tagliolini, black truffle, parmesan cream", basePrice: 2200, categorySlug: "pasta", allergens: ["gluten", "dairy"], modifierGroupIds: [addOns.id], prepMinutes: 14, station: "kitchen", isFeatured: true },
    { sku: "PA-004", name: "Seafood Linguine", description: "Prawns, mussels, calamari, garlic-white wine", basePrice: 2300, categorySlug: "pasta", allergens: ["gluten", "shellfish"], prepMinutes: 15, station: "kitchen" },
    { sku: "PA-005", name: "Lasagna Bolognese", description: "Slow-simmered ragù, béchamel, mozzarella", basePrice: 1700, categorySlug: "pasta", allergens: ["gluten", "dairy"], prepMinutes: 14, station: "kitchen" },

    { sku: "DE-001", name: "Tiramisu", description: "Classic mascarpone, espresso, cocoa", basePrice: 750, categorySlug: "desserts", allergens: ["dairy", "gluten"], prepMinutes: 4, station: "dessert", isFeatured: true },
    { sku: "DE-002", name: "Chocolate Lava Cake", description: "Warm chocolate cake, vanilla ice cream", basePrice: 850, categorySlug: "desserts", allergens: ["dairy", "gluten", "nuts"], prepMinutes: 10, station: "dessert", isPopular: true },
    { sku: "DE-003", name: "Cheesecake", description: "NY-style, berry compote", basePrice: 800, categorySlug: "desserts", allergens: ["dairy", "gluten"], prepMinutes: 4, station: "dessert" },
    { sku: "DE-004", name: "Affogato", description: "Vanilla gelato, hot espresso", basePrice: 650, categorySlug: "desserts", allergens: ["dairy"], prepMinutes: 4, station: "dessert" },
    { sku: "DE-005", name: "Crème Brûlée", description: "Tahitian vanilla custard", basePrice: 750, categorySlug: "desserts", allergens: ["dairy"], prepMinutes: 4, station: "dessert" },

    { sku: "DR-001", name: "Sparkling Water", description: "San Pellegrino 750ml", basePrice: 400, categorySlug: "drinks", modifierGroupIds: [sizeGroup.id], prepMinutes: 1, station: "bar" },
    { sku: "DR-002", name: "Espresso", description: "Double shot", basePrice: 350, categorySlug: "drinks", prepMinutes: 2, station: "bar", isPopular: true },
    { sku: "DR-003", name: "Cappuccino", description: "Espresso, steamed milk, foam art", basePrice: 450, categorySlug: "drinks", allergens: ["dairy"], prepMinutes: 3, station: "bar" },
    { sku: "DR-004", name: "Fresh OJ", description: "Freshly squeezed", basePrice: 500, categorySlug: "drinks", prepMinutes: 3, station: "bar" },
    { sku: "DR-005", name: "House Red", description: "Glass, 175ml", basePrice: 900, categorySlug: "drinks", prepMinutes: 1, station: "bar" },
    { sku: "DR-006", name: "House White", description: "Glass, 175ml", basePrice: 900, categorySlug: "drinks", prepMinutes: 1, station: "bar" },
    { sku: "DR-007", name: "IPA Beer", description: "Local craft IPA, 330ml", basePrice: 750, categorySlug: "drinks", prepMinutes: 1, station: "bar" },
    { sku: "DR-008", name: "Margarita", description: "Tequila, lime, triple sec, salt rim", basePrice: 1200, categorySlug: "drinks", prepMinutes: 4, station: "bar", isFeatured: true },
    { sku: "DR-009", name: "Iced Tea", description: "Black tea, lemon, mint", basePrice: 450, categorySlug: "drinks", prepMinutes: 2, station: "bar" },
    { sku: "DR-010", name: "Lemonade", description: "House-made, fresh mint", basePrice: 450, categorySlug: "drinks", prepMinutes: 2, station: "bar" },
  ]

  for (const def of itemDefs) {
    await prisma.menuItem.upsert({
      where: { menuId_sku: { menuId: menu.id, sku: def.sku } },
      update: {},
      create: {
        menuId: menu.id,
        categoryId: cats[def.categorySlug],
        sku: def.sku,
        name: def.name,
        description: def.description,
        basePrice: def.basePrice,
        taxCategory: "standard",
        prepMinutes: def.prepMinutes ?? 15,
        station: def.station ?? "kitchen",
        isFeatured: def.isFeatured ?? false,
        isPopular: def.isPopular ?? false,
        visibility: "visible",
        prices: { create: [{ channel: "dine_in", amount: def.basePrice, currency: "USD" }] },
      },
    })
  }

  // ─── INGREDIENTS ───
  const ingredientDefs = [
    { sku: "ING-TOM", name: "Tomato", category: "produce", baseUnit: "kg", reorderLevel: 5, reorderQty: 20, lastCostPerBase: 3.5 },
    { sku: "ING-LET", name: "Lettuce", category: "produce", baseUnit: "kg", reorderLevel: 3, reorderQty: 15, lastCostPerBase: 2.8 },
    { sku: "ING-BEE", name: "Ground Beef", category: "protein", baseUnit: "kg", reorderLevel: 10, reorderQty: 30, lastCostPerBase: 12.0 },
    { sku: "ING-CHE", name: "Cheddar", category: "dairy", baseUnit: "kg", reorderLevel: 4, reorderQty: 12, lastCostPerBase: 9.5 },
    { sku: "ING-BUN", name: "Burger Bun", category: "bakery", baseUnit: "each", reorderLevel: 50, reorderQty: 200, lastCostPerBase: 0.4 },
    { sku: "ING-SAL", name: "Salmon Fillet", category: "protein", baseUnit: "kg", reorderLevel: 6, reorderQty: 20, lastCostPerBase: 28.0 },
    { sku: "ING-CHO", name: "Chocolate", category: "dry", baseUnit: "kg", reorderLevel: 2, reorderQty: 10, lastCostPerBase: 14.0 },
    { sku: "ING-CRE", name: "Heavy Cream", category: "dairy", baseUnit: "L", reorderLevel: 5, reorderQty: 20, lastCostPerBase: 4.5 },
    { sku: "ING-PAS", name: "Spaghetti", category: "dry", baseUnit: "kg", reorderLevel: 8, reorderQty: 30, lastCostPerBase: 2.0 },
    { sku: "ING-OIL", name: "Olive Oil", category: "dry", baseUnit: "L", reorderLevel: 3, reorderQty: 12, lastCostPerBase: 11.0 },
  ]
  const ingredients: Record<string, string> = {}
  for (const def of ingredientDefs) {
    const i = await prisma.ingredient.upsert({
      where: { branchId_sku: { branchId: branch.id, sku: def.sku } },
      update: {},
      create: { ...def, branchId: branch.id, status: "active" },
    })
    ingredients[def.sku] = i.id
  }

  // Opening stock for each ingredient
  for (const id of Object.values(ingredients)) {
    const existing = await prisma.stockMovement.findFirst({ where: { ingredientId: id, type: "opening" } })
    if (!existing) {
      await prisma.stockMovement.create({
        data: { ingredientId: id, type: "opening", quantity: 25, unitCost: 0, reason: "seed" },
      })
    }
  }

  // ─── SUPPLIERS ───
  const supplierDefs = [
    { name: "Coastal Produce Co", contactName: "Maria Chen", phone: "+1-415-555-1001", email: "orders@coastalproduce.test", leadTimeDays: 1 },
    { name: "Pacific Meats", contactName: "Tom Reed", phone: "+1-415-555-1002", email: "orders@pacificmeats.test", leadTimeDays: 2 },
    { name: "Bay Area Dairy", contactName: "Anna Kim", phone: "+1-415-555-1003", email: "orders@baydairy.test", leadTimeDays: 1 },
    { name: "Vineyard Imports", contactName: "David Wright", phone: "+1-415-555-1004", email: "orders@vineyard.test", leadTimeDays: 5 },
  ]
  const suppliers: { id: string; name: string }[] = []
  for (const def of supplierDefs) {
    const s = await prisma.supplier.upsert({
      where: { id: `sup-${def.name.toLowerCase().replace(/\s+/g, "-")}` },
      update: {},
      create: { ...def, status: "active" },
    })
    suppliers.push({ id: s.id, name: s.name })
  }

  // ─── PURCHASE ORDERS ───
  // PO 1: Draft from Pacific Meats
  const existingPo1 = await prisma.purchaseOrder.findFirst({ where: { branchId: branch.id, poNumber: "PO-SEED-001" } })
  if (!existingPo1) {
    await prisma.purchaseOrder.create({
      data: {
        branchId: branch.id,
        supplierId: suppliers[1].id,
        poNumber: "PO-SEED-001",
        status: "draft",
        totalAmount: 12000 * 12,
        currency: "USD",
        notes: "Weekly meat order",
        lines: {
          create: [
            { ingredientId: ingredients["ING-BEE"], quantityOrdered: 20, unit: "kg", unitCost: 12.0 },
            { ingredientId: ingredients["ING-SAL"], quantityOrdered: 8, unit: "kg", unitCost: 28.0 },
          ],
        },
      },
    })
  }

  // ─── CUSTOMERS ───
  const customerDefs = [
    { displayName: "Aria Patel", phone: "+14155550101", email: "aria@example.test" },
    { displayName: "Ben Suzuki", phone: "+14155550102", email: "ben@example.test" },
    { displayName: "Chloe Garcia", phone: "+14155550103", email: "chloe@example.test" },
  ]
  for (const def of customerDefs) {
    const c = await prisma.customer.upsert({
      where: { phone: def.phone },
      update: {},
      create: { ...def, status: "active" },
    })
    // Loyalty account
    await prisma.loyaltyAccount.upsert({
      where: { customerId: c.id },
      update: {},
      create: { customerId: c.id, pointsBalance: 100, lifetimeEarned: 100 },
    })
  }

  // ─── OFFERS ───
  const offers = [
    { code: "MAINS10", name: "10% off all mains", type: "percentage", valueType: "percent", value: 1000, applicableMode: "all", maxRedemptions: 500, perCustomerLimit: 1, status: "active" },
    { code: "DESSERT50", name: "Free dessert over $50", type: "fixed_amount", valueType: "amount", value: 800, minSpend: 5000, applicableMode: "all", maxRedemptions: 200, perCustomerLimit: 1, status: "active" },
  ]
  for (const o of offers) {
    await prisma.offer.upsert({
      where: { code: o.code },
      update: {},
      create: { ...o, branchId: branch.id, combinable: false, priority: 1 },
    })
  }

  // ─── ROLES ───
  const roleRecords: Record<string, string> = {}
  for (const r of ROLES) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: {},
      create: r,
    })
    roleRecords[r.name] = role.id
  }

  // ─── EMPLOYEES ───
  const employeeDefs = [
    { employeeCode: "EMP-001", displayName: "Riley Patel", phone: "+14155550201", email: "riley@saffronandsalt.test", branchId: branch.id, role: "Manager" },
    { employeeCode: "EMP-002", displayName: "Marco Rossi", phone: "+14155550202", email: "marco@saffronandsalt.test", branchId: branch.id, role: "Chef" },
    { employeeCode: "EMP-003", displayName: "Sara Lin", phone: "+14155550203", email: "sara@saffronandsalt.test", branchId: branch.id, role: "Server" },
    { employeeCode: "EMP-004", displayName: "Jaden Cole", phone: "+14155550204", email: "jaden@saffronandsalt.test", branchId: branch.id, role: "Cashier" },
    { employeeCode: "EMP-005", displayName: "Nora Smith", phone: "+14155550205", email: "nora@saffronandsalt.test", branchId: branch.id, role: "Server" },
  ]
  const empRecords: Record<string, string> = {}
  for (const def of employeeDefs) {
    const e = await prisma.employee.upsert({
      where: { employeeCode: def.employeeCode },
      update: {},
      create: {
        employeeCode: def.employeeCode,
        displayName: def.displayName,
        phone: def.phone,
        email: def.email,
        branchId: def.branchId,
        status: "active",
        employmentType: "full_time",
        skills: [],
      },
    })
    empRecords[def.displayName] = e.id
    await prisma.employeeRole.upsert({
      where: { employeeId_roleId_branchId: { employeeId: e.id, roleId: roleRecords[def.role], branchId: def.branchId } },
      update: {},
      create: { employeeId: e.id, roleId: roleRecords[def.role], branchId: def.branchId },
    })
  }

  // Shifts for today
  const today = new Date()
  today.setUTCHours(10, 0, 0, 0)
  const shiftEnds = (h: number) => {
    const d = new Date(today)
    d.setUTCHours(h, 0, 0, 0)
    return d
  }
  const shifts = [
    { who: "Marco Rossi", startH: 10, endH: 18, role: "Chef", station: "kitchen" },
    { who: "Riley Patel", startH: 9, endH: 17, role: "Manager", station: "floor" },
    { who: "Sara Lin", startH: 11, endH: 19, role: "Server", station: "main-hall" },
    { who: "Sara Lin", startH: 17, endH: 23, role: "Server", station: "patio" },
    { who: "Jaden Cole", startH: 12, endH: 20, role: "Cashier", station: "pos" },
    { who: "Nora Smith", startH: 16, endH: 23, role: "Server", station: "main-hall" },
  ]
  for (const s of shifts) {
    const eid = empRecords[s.who]
    if (!eid) continue
    const exists = await prisma.shift.findFirst({ where: { employeeId: eid, startsAt: shiftEnds(s.startH) } })
    if (!exists) {
      await prisma.shift.create({
        data: {
          branchId: branch.id,
          employeeId: eid,
          startsAt: shiftEnds(s.startH),
          endsAt: shiftEnds(s.endH),
          role: s.role,
          station: s.station,
          status: "scheduled",
        },
      })
    }
  }

  // ─── DEMO SIGN-INS ───
  // /docs publishes these five accounts, so they have to be real Better Auth
  // identities — a User row, a credential Account row holding the scrypt hash,
  // and a Member row in the org. The Employee records above are business data
  // and carry no login of their own.
  const demoUsers = [
    { email: "owner@saffronandsalt.test", name: "Aarav Khan", memberRole: "owner" },
    { email: "riley@saffronandsalt.test", name: "Riley Patel", memberRole: "admin" },
    { email: "marco@saffronandsalt.test", name: "Marco Rossi", memberRole: "member" },
    { email: "sara@saffronandsalt.test", name: "Sara Lin", memberRole: "member" },
    { email: "jaden@saffronandsalt.test", name: "Jaden Cole", memberRole: "member" },
  ]
  for (const def of demoUsers) {
    const user = await prisma.user.upsert({
      where: { email: def.email },
      update: { name: def.name, emailVerified: true },
      create: {
        id: randomUUID(),
        email: def.email,
        name: def.name,
        emailVerified: true,
      },
    })

    const password = await hashPassword(DEMO_PASSWORD)
    const account = await prisma.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
    })
    if (account) {
      await prisma.account.update({
        where: { id: account.id },
        data: { accountId: user.id, password },
      })
    } else {
      await prisma.account.create({
        data: {
          id: randomUUID(),
          accountId: user.id,
          providerId: "credential",
          userId: user.id,
          password,
        },
      })
    }

    await prisma.member.upsert({
      where: {
        organizationId_userId: { organizationId: org.id, userId: user.id },
      },
      update: { role: def.memberRole },
      create: {
        id: randomUUID(),
        organizationId: org.id,
        userId: user.id,
        role: def.memberRole,
      },
    })
  }
  console.log(
    `   ✓ ${demoUsers.length} demo sign-ins — password: "${DEMO_PASSWORD}"`,
  )

  // ─── CASH DRAWER ───
  const drawerExists = await prisma.cashDrawer.findFirst({ where: { branchId: branch.id, status: "open" } })
  if (!drawerExists) {
    await prisma.cashDrawer.create({
      data: {
        branchId: branch.id,
        staffId: empRecords["Jaden Cole"] ?? null,
        openingFloat: 10000,
        status: "open",
      },
    })
  }

  // ─── SAMPLE VISITOR + VISIT ───
  const visitor = await prisma.visitor.upsert({
    where: { anonymousId: "seed-visitor-1" },
    update: {},
    create: { anonymousId: "seed-visitor-1" },
  })
  await prisma.visit.upsert({
    where: { id: "seed-visit-1" },
    update: {},
    create: {
      id: "seed-visit-1",
      visitorId: visitor.id,
      branchId: branch.id,
      channel: "direct",
      status: "open",
    },
  })

  // ─── AUDIT LOG ───
  const auditCount = await prisma.auditLog.count()
  if (auditCount === 0) {
    await prisma.auditLog.create({
      data: {
        actorType: "system",
        action: "system.seed",
        entityType: "Organization",
        entityId: org.id,
        reason: "Initial seed completed",
        branchId: branch.id,
      },
    })
  }

  console.log("✅ Seed complete.")
  console.log(`   Org: ${org.name} (${org.id})`)
  console.log(`   Branch: ${branch.name} (${branch.id})`)
  console.log(`   Floors: 2, Tables: ${tables.length}`)
  console.log(`   Menu items: ${itemDefs.length}, Modifier groups: 3, Allergens: ${ALLERGEN_CODES.length}`)
  console.log(`   Customers: ${customerDefs.length}, Loyalty accounts: ${customerDefs.length}`)
  console.log(`   Offers: ${offers.length}`)
  console.log(`   Ingredients: ${ingredientDefs.length}, Suppliers: ${supplierDefs.length}, POs: 1`)
  console.log(`   Employees: ${employeeDefs.length}, Shifts today: ${shifts.length}`)
}

seed()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })