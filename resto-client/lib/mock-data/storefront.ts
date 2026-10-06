/**
 * Storefront fixtures — the customer-facing catalog shared by every
 * storefront variant (store-7, store-8, …). Mock-only: read by
 * `components/storefront/queries/*`, mutated in the client session
 * (reviews, placed orders) — nothing persists server-side.
 *
 * Money is minor units (poisha) with BDT as the demo currency. Tax, fees
 * and ETAs here are demo values; the platform plan makes them branch
 * configuration later.
 */

// ────────────────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────────────────

export type StorefrontVariant = { id: string; name: string; priceDelta: number }
export type StorefrontAddon = { id: string; name: string; priceDelta: number }

export type StorefrontCategory = {
  id: string
  slug: string
  name: string
  /** Compact label for circular rails. */
  short: string
  imageUrl: string
  position: number
}

export type StorefrontMenuItem = {
  id: string
  slug: string
  name: string
  description: string
  categoryId: string
  price: number
  discountPrice?: number
  imageUrl: string
  diet: "veg" | "nonveg"
  rating: number
  ratingCount: number
  prepMinutes: number
  tags: Array<"popular" | "bestseller" | "new" | "chef">
  allergens: string[]
  ingredients: string[]
  variants: StorefrontVariant[]
  addons: StorefrontAddon[]
  soldOut?: boolean
}

export type StorefrontOffer = {
  id: string
  title: string
  description: string
  code?: string
  valueType: "percent" | "fixed" | "freebie"
  value: number
  maxDiscountMinor?: number
  minOrderMinor?: number
  imageUrl?: string
  expiresAt?: string
}

export type StorefrontReview = {
  id: string
  itemId: string | null
  author: string
  rating: number
  text: string
  createdAt: string
}

export type FulfilmentMode = "dine_in" | "pickup" | "delivery"
export type PaymentMethod = "cash" | "card" | "online"

export type StorefrontOrderLine = {
  id: string
  itemId: string
  slug: string
  name: string
  imageUrl: string
  variantName?: string
  addonNames: string[]
  unitPrice: number
  quantity: number
  notes?: string
  lineTotal: number
}

export type StorefrontOrder = {
  id: string
  publicReference: string
  mode: FulfilmentMode
  tableLabel?: string
  placedAt: string
  scheduledFor?: string | null
  deliveryAddress?: string
  customer?: { name?: string; phone?: string }
  lines: StorefrontOrderLine[]
  subtotal: number
  discount: number
  tax: number
  deliveryFee: number
  /** Persisted so historic bills stay reconstructable. */
  serviceChargeMinor?: number
  total: number
  note?: string | null
  promoCode?: string | null
  paymentMethod: PaymentMethod
  cancelled?: boolean
  rating?: number | null
}

export type StorefrontAddress = {
  id: string
  label: "Home" | "Work" | "Other"
  line1: string
  area: string
  city: string
  instructions?: string
}

export type StorefrontLoyaltyAccount = {
  visitsCompleted: number
  target: number
  lifetimeVisits: number
  pendingVisit: boolean
  /** Order whose completion earns the reserved visit. */
  reservedOrderId: string | null
  redeemedRewardIds: string[]
}

export type StorefrontReward = {
  id: string
  title: string
  description: string
  stampsRequired: number
}

export type StorefrontNotification = {
  id: string
  kind: "order" | "offer" | "loyalty"
  title: string
  body: string
  createdAt: string
  read: boolean
}

export type StorefrontRestaurant = {
  tagline: string
  coverImageUrl: string
  rating: number
  ratingCount: number
  priceLevel: string
  /** Cuisine labels shown in the storefront header ("Pizza • Burgers"). */
  cuisines: string[]
  openStatus: "open" | "closing_soon" | "closed"
  closesAt: string
  hours: Array<{ days: string; time: string }>
  address: string
  phone: string
  mapQuery: string
  socials: Array<{ id: string; label: string; href: string }>
  wifi: { ssid: string; password: string }
  delivery: {
    feeMinor: number
    freeOverMinor: number
    etaLabel: string
    radiusKm: number
  }
  pickup: { etaLabel: string }
  pricing: { taxRateBps: number; serviceChargeBps: number }
}

// ────────────────────────────────────────────────────────────────────────
// Restaurant
// ────────────────────────────────────────────────────────────────────────

export const storefrontRestaurant: StorefrontRestaurant = {
  tagline:
    "Wood-fired pizza, smash burgers & dum biryani — dine-in or delivered hot.",
  coverImageUrl:
    "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=70",
  rating: 4.6,
  ratingCount: 1284,
  priceLevel: "৳৳",
  cuisines: ["Pizza", "Burgers", "Biryani"],
  openStatus: "open",
  closesAt: "11:30 PM",
  hours: [{ days: "Every day", time: "11:00 AM – 11:30 PM" }],
  address: "House 12, Road 5, Dhanmondi, Dhaka 1205",
  phone: "+880 1711-000000",
  mapQuery: "Dhanmondi Road 5, Dhaka",
  socials: [
    { id: "google", label: "Google Business", href: "https://maps.google.com" },
    { id: "facebook", label: "Facebook", href: "https://facebook.com" },
    { id: "instagram", label: "Instagram", href: "https://instagram.com" },
    { id: "tiktok", label: "TikTok", href: "https://tiktok.com" },
  ],
  // Demo-only credentials. Real Wi-Fi secrets must be fetched on demand
  // server-side, never shipped in the client bundle (Plan 08).
  wifi: { ssid: "SpiceRoute_Guest", password: "chill2026" },
  delivery: {
    feeMinor: 4000,
    freeOverMinor: 50000,
    etaLabel: "25–35 min",
    radiusKm: 5,
  },
  pickup: { etaLabel: "15–20 min" },
  pricing: { taxRateBps: 500, serviceChargeBps: 0 },
}

// ────────────────────────────────────────────────────────────────────────
// Categories
// ────────────────────────────────────────────────────────────────────────

const img = (id: string, w = 400) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`

export const storefrontCategories: StorefrontCategory[] = [
  {
    id: "cat_pizza",
    slug: "pizza",
    name: "Wood-Fired Pizza",
    short: "Pizza",
    imageUrl: img("1513104890138-7c749659a591"),
    position: 1,
  },
  {
    id: "cat_burgers",
    slug: "burgers",
    name: "Burgers & Sandwiches",
    short: "Burgers",
    imageUrl: img("1568901346375-23c9450c58cd"),
    position: 2,
  },
  {
    id: "cat_biryani",
    slug: "biryani",
    name: "Biryani & Rice",
    short: "Biryani",
    imageUrl: img("1589302168068-964664d93dc0"),
    position: 3,
  },
  {
    id: "cat_pasta",
    slug: "pasta",
    name: "Pasta",
    short: "Pasta",
    imageUrl: img("1621996346565-e3dbc646d9a9"),
    position: 4,
  },
  {
    id: "cat_starters",
    slug: "starters",
    name: "Starters & Sides",
    short: "Starters",
    imageUrl: img("1562967914-608f82629710"),
    position: 5,
  },
  {
    id: "cat_drinks",
    slug: "drinks",
    name: "Drinks",
    short: "Drinks",
    imageUrl: img("1544145945-f90425340c7e"),
    position: 6,
  },
  {
    id: "cat_desserts",
    slug: "desserts",
    name: "Desserts",
    short: "Desserts",
    imageUrl: img("1565958011703-44f9829ba187"),
    position: 7,
  },
  {
    id: "cat_combos",
    slug: "combos",
    name: "Combos & Platters",
    short: "Combos",
    imageUrl: img("1504674900247-0877df9cc836"),
    position: 8,
  },
]

// ────────────────────────────────────────────────────────────────────────
// Menu items
// ────────────────────────────────────────────────────────────────────────

const sizeVariant = (deltaLarge: number): StorefrontVariant[] => [
  { id: "v_reg", name: "Regular", priceDelta: 0 },
  { id: "v_large", name: "Large", priceDelta: deltaLarge },
]

const cheeseAddon: StorefrontAddon = {
  id: "a_cheese",
  name: "Extra cheese",
  priceDelta: 6000,
}
const jalapenoAddon: StorefrontAddon = {
  id: "a_jalapeno",
  name: "Jalapeños",
  priceDelta: 4000,
}

export const storefrontMenuItems: StorefrontMenuItem[] = [
  // Pizza
  {
    id: "s7_m_pizza_margherita",
    slug: "margherita-pizza",
    name: "Margherita Pizza",
    description:
      "San Marzano tomato, fior di latte, basil, olive oil on a 48-hour dough.",
    categoryId: "cat_pizza",
    price: 36000,
    discountPrice: 32000,
    imageUrl: img("1565299624946-b28f40a0ae38"),
    diet: "veg",
    rating: 4.7,
    ratingCount: 412,
    prepMinutes: 18,
    tags: ["bestseller"],
    allergens: ["gluten", "dairy"],
    ingredients: ["Dough", "Tomato", "Mozzarella", "Basil", "Olive oil"],
    variants: sizeVariant(20000),
    addons: [
      cheeseAddon,
      jalapenoAddon,
      { id: "a_olives", name: "Black olives", priceDelta: 3500 },
    ],
  },
  {
    id: "s7_m_pizza_pepperoni",
    slug: "pepperoni-pizza",
    name: "Pepperoni Pizza",
    description:
      "Crispy-edged pepperoni, mozzarella, oregano and hot honey drizzle.",
    categoryId: "cat_pizza",
    price: 46000,
    imageUrl: img("1513104890138-7c749659a591"),
    diet: "nonveg",
    rating: 4.8,
    ratingCount: 508,
    prepMinutes: 18,
    tags: ["popular", "bestseller"],
    allergens: ["gluten", "dairy"],
    ingredients: ["Dough", "Tomato", "Mozzarella", "Pepperoni", "Hot honey"],
    variants: sizeVariant(22000),
    addons: [cheeseAddon, jalapenoAddon],
  },
  {
    id: "s7_m_pizza_bbq",
    slug: "smoky-bbq-chicken-pizza",
    name: "Smoky BBQ Chicken Pizza",
    description: "Grilled chicken, smoky BBQ sauce, red onion, coriander.",
    categoryId: "cat_pizza",
    price: 48000,
    imageUrl: img("1594007654729-407eedc4be65"),
    diet: "nonveg",
    rating: 4.5,
    ratingCount: 231,
    prepMinutes: 20,
    tags: [],
    allergens: ["gluten", "dairy"],
    ingredients: ["Dough", "BBQ sauce", "Chicken", "Mozzarella", "Red onion"],
    variants: sizeVariant(22000),
    addons: [cheeseAddon, jalapenoAddon],
  },

  // Burgers
  {
    id: "s7_m_burger_classic",
    slug: "classic-cheese-burger",
    name: "Classic Cheese Burger",
    description:
      "Smashed beef patty, cheddar, pickles, house sauce, brioche bun.",
    categoryId: "cat_burgers",
    price: 32000,
    imageUrl: img("1568901346375-23c9450c58cd"),
    diet: "nonveg",
    rating: 4.9,
    ratingCount: 720,
    prepMinutes: 14,
    tags: ["bestseller", "popular"],
    allergens: ["gluten", "dairy", "eggs"],
    ingredients: [
      "Beef patty",
      "Cheddar",
      "Pickles",
      "House sauce",
      "Brioche bun",
    ],
    variants: [
      { id: "v_single", name: "Single patty", priceDelta: 0 },
      { id: "v_double", name: "Double patty", priceDelta: 12000 },
    ],
    addons: [
      { id: "a_onion_rings", name: "Crispy onion rings", priceDelta: 4000 },
      { id: "a_sauce", name: "Extra house sauce", priceDelta: 2500 },
      { id: "a_cheese", name: "Extra cheese", priceDelta: 5000 },
    ],
  },
  {
    id: "s7_m_burger_crispy_chicken",
    slug: "crispy-chicken-burger",
    name: "Crispy Chicken Burger",
    description: "Buttermilk-fried chicken, slaw, sriracha mayo, sesame bun.",
    categoryId: "cat_burgers",
    price: 34000,
    discountPrice: 29900,
    imageUrl: img("1606755962773-d324e0a13086"),
    diet: "nonveg",
    rating: 4.7,
    ratingCount: 466,
    prepMinutes: 15,
    tags: ["popular"],
    allergens: ["gluten", "eggs"],
    ingredients: ["Fried chicken", "Slaw", "Sriracha mayo", "Sesame bun"],
    variants: [
      { id: "v_single", name: "Single patty", priceDelta: 0 },
      { id: "v_double", name: "Double patty", priceDelta: 11000 },
    ],
    addons: [
      { id: "a_onion_rings", name: "Crispy onion rings", priceDelta: 4000 },
      { id: "a_sauce", name: "Extra sriracha mayo", priceDelta: 2500 },
    ],
  },
  {
    id: "s7_m_burger_double_smash",
    slug: "double-smash-burger",
    name: "Double Smash Burger",
    description:
      "Two smashed patties, double cheddar, caramelised onion, smoky mayo.",
    categoryId: "cat_burgers",
    price: 46000,
    imageUrl: img("1572802419224-296b0aeee0d9"),
    diet: "nonveg",
    rating: 4.8,
    ratingCount: 388,
    prepMinutes: 16,
    tags: ["chef"],
    allergens: ["gluten", "dairy", "eggs"],
    ingredients: ["Beef patties", "Cheddar", "Caramelised onion", "Smoky mayo"],
    variants: [
      { id: "v_double", name: "Double", priceDelta: 0 },
      { id: "v_triple", name: "Triple", priceDelta: 14000 },
    ],
    addons: [
      { id: "a_onion_rings", name: "Crispy onion rings", priceDelta: 4000 },
      { id: "a_cheese", name: "Extra cheese", priceDelta: 5000 },
    ],
  },
  {
    id: "s7_m_burger_grilled_chicken",
    slug: "grilled-chicken-burger",
    name: "Grilled Chicken Burger",
    description: "Char-grilled chicken breast, lettuce, tomato, garlic aioli.",
    categoryId: "cat_burgers",
    price: 33000,
    imageUrl: img("1571091718767-18b5b1457add"),
    diet: "nonveg",
    rating: 4.4,
    ratingCount: 187,
    prepMinutes: 15,
    tags: [],
    allergens: ["gluten", "eggs"],
    ingredients: ["Chicken breast", "Lettuce", "Tomato", "Garlic aioli"],
    variants: [
      { id: "v_single", name: "Single patty", priceDelta: 0 },
      { id: "v_double", name: "Double patty", priceDelta: 12000 },
    ],
    addons: [{ id: "a_cheese", name: "Extra cheese", priceDelta: 5000 }],
  },

  // Biryani & Rice
  {
    id: "s7_m_biryani_chicken",
    slug: "hyderabadi-chicken-biryani",
    name: "Hyderabadi Chicken Biryani",
    description:
      "Dum-cooked basmati, saffron, tender chicken, raita and salad.",
    categoryId: "cat_biryani",
    price: 38000,
    imageUrl: img("1589302168068-964664d93dc0"),
    diet: "nonveg",
    rating: 4.9,
    ratingCount: 890,
    prepMinutes: 22,
    tags: ["bestseller", "popular", "chef"],
    allergens: ["dairy"],
    ingredients: [
      "Basmati rice",
      "Chicken",
      "Saffron",
      "Fried onion",
      "Yogurt",
    ],
    variants: sizeVariant(15000),
    addons: [
      { id: "a_raita", name: "Extra raita", priceDelta: 3000 },
      { id: "a_salad", name: "Green salad", priceDelta: 2000 },
      { id: "a_egg", name: "Boiled egg", priceDelta: 4000 },
    ],
  },
  {
    id: "s7_m_rice_veg",
    slug: "burnt-garlic-veg-fried-rice",
    name: "Burnt Garlic Veg Fried Rice",
    description:
      "Wok-tossed rice, burnt garlic, garden vegetables, spring onion.",
    categoryId: "cat_biryani",
    price: 24000,
    imageUrl: img("1603133872878-684f208fb84b"),
    diet: "veg",
    rating: 4.3,
    ratingCount: 156,
    prepMinutes: 14,
    tags: [],
    allergens: ["soy"],
    ingredients: [
      "Rice",
      "Garlic",
      "Mixed vegetables",
      "Soy sauce",
      "Spring onion",
    ],
    variants: sizeVariant(10000),
    addons: [
      { id: "a_egg_fried", name: "Add egg", priceDelta: 4000 },
      { id: "a_schezwan", name: "Schezwan sauce", priceDelta: 3000 },
    ],
  },
  {
    id: "s7_m_rice_butter_chicken",
    slug: "butter-chicken-rice-bowl",
    name: "Butter Chicken Rice Bowl",
    description: "Creamy tomato-butter chicken over fragrant basmati rice.",
    categoryId: "cat_biryani",
    price: 36000,
    imageUrl: img("1631515243349-e0cb75fb8d3a"),
    diet: "nonveg",
    rating: 4.6,
    ratingCount: 342,
    prepMinutes: 18,
    tags: ["popular"],
    allergens: ["dairy"],
    ingredients: ["Chicken", "Tomato", "Butter", "Cream", "Basmati rice"],
    variants: sizeVariant(12000),
    addons: [
      { id: "a_naan", name: "Butter naan", priceDelta: 6000 },
      { id: "a_raita", name: "Extra raita", priceDelta: 3000 },
    ],
  },

  // Pasta
  {
    id: "s7_m_pasta_arrabbiata",
    slug: "penne-arrabbiata",
    name: "Penne Arrabbiata",
    description: "Penne in spicy tomato-garlic sauce, chilli flakes, basil.",
    categoryId: "cat_pasta",
    price: 28000,
    imageUrl: img("1621996346565-e3dbc646d9a9"),
    diet: "veg",
    rating: 4.5,
    ratingCount: 208,
    prepMinutes: 16,
    tags: [],
    allergens: ["gluten"],
    ingredients: ["Penne", "Tomato", "Garlic", "Chilli", "Basil"],
    variants: sizeVariant(14000),
    addons: [
      { id: "a_parmesan", name: "Extra parmesan", priceDelta: 5000 },
      { id: "a_garlic_bread", name: "Garlic bread", priceDelta: 6000 },
    ],
  },
  {
    id: "s7_m_pasta_mushroom",
    slug: "creamy-mushroom-pasta",
    name: "Creamy Mushroom Pasta",
    description: "Fettuccine, button and shiitake mushrooms, cream, thyme.",
    categoryId: "cat_pasta",
    price: 34000,
    imageUrl: img("1596797038530-2c107229654b"),
    diet: "veg",
    rating: 4.6,
    ratingCount: 174,
    prepMinutes: 18,
    tags: ["new"],
    allergens: ["gluten", "dairy"],
    ingredients: ["Fettuccine", "Mushrooms", "Cream", "Thyme", "Parmesan"],
    variants: sizeVariant(15000),
    addons: [
      { id: "a_parmesan", name: "Extra parmesan", priceDelta: 5000 },
      { id: "a_garlic_bread", name: "Garlic bread", priceDelta: 6000 },
    ],
  },
  {
    id: "s7_m_pasta_baked_chicken",
    slug: "baked-chicken-pasta",
    name: "Baked Chicken Pasta",
    description:
      "Oven-baked penne, grilled chicken, béchamel, mozzarella crust.",
    categoryId: "cat_pasta",
    price: 42000,
    imageUrl: img("1573080496219-bb080dd4f877"),
    diet: "nonveg",
    rating: 4.7,
    ratingCount: 261,
    prepMinutes: 20,
    tags: ["popular"],
    allergens: ["gluten", "dairy"],
    ingredients: ["Penne", "Chicken", "Béchamel", "Mozzarella"],
    variants: sizeVariant(16000),
    addons: [
      { id: "a_parmesan", name: "Extra parmesan", priceDelta: 5000 },
      { id: "a_garlic_bread", name: "Garlic bread", priceDelta: 6000 },
    ],
  },
  {
    id: "s7_m_pasta_pomodoro",
    slug: "spaghetti-pomodoro",
    name: "Spaghetti Pomodoro",
    description: "Spaghetti, slow-cooked tomato sugo, garlic, torn basil.",
    categoryId: "cat_pasta",
    price: 26000,
    imageUrl: img("1563379926898-05f4575a45d8"),
    diet: "veg",
    rating: 4.4,
    ratingCount: 139,
    prepMinutes: 15,
    tags: [],
    allergens: ["gluten"],
    ingredients: ["Spaghetti", "Tomato", "Garlic", "Basil"],
    variants: sizeVariant(13000),
    addons: [{ id: "a_parmesan", name: "Extra parmesan", priceDelta: 5000 }],
  },

  // Starters & Sides
  {
    id: "s7_m_starter_fried_chicken",
    slug: "crispy-fried-chicken",
    name: "Crispy Fried Chicken",
    description: "Southern-spiced fried chicken, house dip, pickles.",
    categoryId: "cat_starters",
    price: 26000,
    imageUrl: img("1562967914-608f82629710"),
    diet: "nonveg",
    rating: 4.8,
    ratingCount: 534,
    prepMinutes: 16,
    tags: ["popular", "bestseller"],
    allergens: ["gluten", "eggs"],
    ingredients: ["Chicken", "Spiced flour", "House dip", "Pickles"],
    variants: [
      { id: "v_3pc", name: "3 pieces", priceDelta: 0 },
      { id: "v_6pc", name: "6 pieces", priceDelta: 18000 },
    ],
    addons: [{ id: "a_dip", name: "Extra dip", priceDelta: 2500 }],
  },
  {
    id: "s7_m_starter_samosa",
    slug: "punjabi-samosa",
    name: "Punjabi Samosa (2 pcs)",
    description: "Flaky pastry, spiced potato-pea filling, tamarind chutney.",
    categoryId: "cat_starters",
    price: 12000,
    imageUrl: img("1601050690597-df0568f70950"),
    diet: "veg",
    rating: 4.6,
    ratingCount: 298,
    prepMinutes: 10,
    tags: ["bestseller"],
    allergens: ["gluten"],
    ingredients: ["Pastry", "Potato", "Peas", "Spices", "Tamarind chutney"],
    variants: [],
    addons: [{ id: "a_dip", name: "Extra chutney", priceDelta: 2000 }],
  },
  {
    id: "s7_m_starter_skewers",
    slug: "mixed-grill-skewers",
    name: "Mixed Grill Skewers",
    description:
      "Char-grilled chicken and beef skewers, mint chutney, grilled lime.",
    categoryId: "cat_starters",
    price: 38000,
    imageUrl: img("1555939594-58d7cb561ad1"),
    diet: "nonveg",
    rating: 4.7,
    ratingCount: 213,
    prepMinutes: 20,
    tags: ["chef"],
    allergens: [],
    ingredients: ["Chicken", "Beef", "Mint chutney", "Lime"],
    variants: [],
    addons: [{ id: "a_naan", name: "Butter naan", priceDelta: 6000 }],
  },
  {
    id: "s7_m_starter_potatoes",
    slug: "herb-sauteed-potatoes",
    name: "Herb Sautéed Potatoes",
    description: "Baby potatoes, rosemary butter, garlic, sea salt.",
    categoryId: "cat_starters",
    price: 18000,
    imageUrl: img("1512058564366-18510be2db19"),
    diet: "veg",
    rating: 4.2,
    ratingCount: 96,
    prepMinutes: 12,
    tags: [],
    allergens: ["dairy"],
    ingredients: ["Potatoes", "Rosemary", "Butter", "Garlic"],
    variants: [],
    addons: [{ id: "a_cheese", name: "Cheese sprinkle", priceDelta: 4000 }],
  },
  {
    id: "s7_m_starter_chicken_basket",
    slug: "loaded-chicken-basket",
    name: "Loaded Chicken Basket",
    description: "Popcorn chicken, fries, slaw and two dips — made to share.",
    categoryId: "cat_starters",
    price: 44000,
    imageUrl: img("1626082927389-6cd097cdc6ec"),
    diet: "nonveg",
    rating: 4.5,
    ratingCount: 178,
    prepMinutes: 18,
    tags: [],
    allergens: ["gluten", "eggs"],
    ingredients: ["Chicken", "Fries", "Slaw", "Dips"],
    variants: [],
    addons: [{ id: "a_dip", name: "Extra dip", priceDelta: 2500 }],
  },
  {
    id: "s7_m_starter_salad",
    slug: "grilled-chicken-salad",
    name: "Grilled Chicken Salad",
    description:
      "Grilled chicken, greens, cherry tomato, corn, honey-lime dressing.",
    categoryId: "cat_starters",
    price: 30000,
    imageUrl: img("1546069901-ba9599a7e63c"),
    diet: "nonveg",
    rating: 4.4,
    ratingCount: 121,
    prepMinutes: 12,
    tags: ["new"],
    allergens: [],
    ingredients: [
      "Chicken",
      "Mixed greens",
      "Corn",
      "Cherry tomato",
      "Honey-lime dressing",
    ],
    variants: [],
    addons: [{ id: "a_avocado", name: "Avocado", priceDelta: 7000 }],
  },
  {
    id: "s7_m_starter_bowl",
    slug: "avocado-veggie-bowl",
    name: "Avocado Veggie Bowl",
    description:
      "Quinoa, avocado, roasted chickpeas, pickled veg, tahini drizzle.",
    categoryId: "cat_starters",
    price: 32000,
    imageUrl: img("1512621776951-a57141f2eefd"),
    diet: "veg",
    rating: 4.6,
    ratingCount: 143,
    prepMinutes: 12,
    tags: ["new"],
    allergens: ["sesame"],
    ingredients: [
      "Quinoa",
      "Avocado",
      "Chickpeas",
      "Pickled vegetables",
      "Tahini",
    ],
    variants: [],
    addons: [{ id: "a_egg", name: "Poached egg", priceDelta: 4000 }],
  },

  // Drinks
  {
    id: "s7_m_drink_latte",
    slug: "cafe-latte",
    name: "Café Latte",
    description: "Double-shot espresso, steamed milk, velvet microfoam.",
    categoryId: "cat_drinks",
    price: 18000,
    imageUrl: img("1495474472287-4d71bcdd2085"),
    diet: "veg",
    rating: 4.6,
    ratingCount: 204,
    prepMinutes: 6,
    tags: [],
    allergens: ["dairy"],
    ingredients: ["Espresso", "Milk"],
    variants: [
      { id: "v_reg", name: "Regular", priceDelta: 0 },
      { id: "v_large", name: "Large", priceDelta: 5000 },
    ],
    addons: [
      { id: "a_shot", name: "Extra shot", priceDelta: 3000 },
      { id: "a_cream", name: "Whipped cream", priceDelta: 2500 },
    ],
  },
  {
    id: "s7_m_drink_cold_brew",
    slug: "signature-cold-brew",
    name: "Signature Cold Brew",
    description: "18-hour steeped single-origin beans over ice, lightly sweet.",
    categoryId: "cat_drinks",
    price: 22000,
    imageUrl: img("1541544181051-e46607bc22a4"),
    diet: "veg",
    rating: 4.5,
    ratingCount: 118,
    prepMinutes: 4,
    tags: ["new"],
    allergens: [],
    ingredients: ["Cold brew", "Ice", "Cane sugar"],
    variants: sizeVariant(5000),
    addons: [{ id: "a_cream", name: "Whipped cream", priceDelta: 2500 }],
  },
  {
    id: "s7_m_drink_mocktail",
    slug: "tropical-mocktail",
    name: "Tropical Mocktail",
    description: "Mango, passion fruit, lime and soda over crushed ice.",
    categoryId: "cat_drinks",
    price: 20000,
    imageUrl: img("1544145945-f90425340c7e"),
    diet: "veg",
    rating: 4.3,
    ratingCount: 87,
    prepMinutes: 5,
    tags: [],
    allergens: [],
    ingredients: ["Mango", "Passion fruit", "Lime", "Soda"],
    variants: [],
    addons: [],
  },

  // Desserts
  {
    id: "s7_m_dessert_brownie",
    slug: "chocolate-fudge-brownie",
    name: "Chocolate Fudge Brownie",
    description: "Warm fudge brownie, vanilla ice cream, salted caramel.",
    categoryId: "cat_desserts",
    price: 22000,
    imageUrl: img("1563805042-7684c019e1cb"),
    diet: "veg",
    rating: 4.9,
    ratingCount: 431,
    prepMinutes: 8,
    tags: ["bestseller"],
    allergens: ["gluten", "dairy", "eggs"],
    ingredients: [
      "Dark chocolate",
      "Butter",
      "Eggs",
      "Vanilla ice cream",
      "Caramel",
    ],
    variants: [],
    addons: [
      { id: "a_icecream", name: "Extra ice cream scoop", priceDelta: 7000 },
    ],
  },
  {
    id: "s7_m_dessert_tiramisu",
    slug: "classic-tiramisu",
    name: "Classic Tiramisu",
    description: "Espresso-soaked savoiardi, mascarpone cream, cocoa dust.",
    categoryId: "cat_desserts",
    price: 24000,
    discountPrice: 21000,
    imageUrl: img("1551024506-0bccd828d307"),
    diet: "veg",
    rating: 4.7,
    ratingCount: 265,
    prepMinutes: 6,
    tags: ["popular"],
    allergens: ["gluten", "dairy", "eggs"],
    ingredients: ["Savoiardi", "Espresso", "Mascarpone", "Cocoa"],
    variants: [],
    addons: [{ id: "a_icecream", name: "Ice cream scoop", priceDelta: 7000 }],
  },
  {
    id: "s7_m_dessert_pannacotta",
    slug: "strawberry-panna-cotta",
    name: "Strawberry Panna Cotta",
    description: "Silky vanilla panna cotta, macerated strawberries, mint.",
    categoryId: "cat_desserts",
    price: 23000,
    imageUrl: img("1488477181946-6428a0291777"),
    diet: "veg",
    rating: 4.6,
    ratingCount: 152,
    prepMinutes: 6,
    tags: [],
    allergens: ["dairy"],
    ingredients: ["Cream", "Vanilla", "Strawberry", "Mint"],
    variants: [],
    addons: [],
  },
  {
    id: "s7_m_dessert_cheesecake",
    slug: "raspberry-cheesecake",
    name: "Raspberry Cheesecake",
    description: "Baked cheesecake, raspberry compote, buttery biscuit base.",
    categoryId: "cat_desserts",
    price: 24000,
    imageUrl: img("1565958011703-44f9829ba187"),
    diet: "veg",
    rating: 4.8,
    ratingCount: 309,
    prepMinutes: 6,
    tags: ["chef"],
    allergens: ["gluten", "dairy", "eggs"],
    ingredients: ["Cream cheese", "Raspberry", "Biscuit base", "Butter"],
    variants: [],
    addons: [],
  },
  {
    id: "s7_m_dessert_pancakes",
    slug: "buttermilk-pancakes",
    name: "Buttermilk Pancakes",
    description: "Fluffy stack, maple syrup, whipped butter, berries.",
    categoryId: "cat_desserts",
    price: 20000,
    imageUrl: img("1567620905732-2d1ec7ab7445"),
    diet: "veg",
    rating: 4.5,
    ratingCount: 176,
    prepMinutes: 10,
    tags: [],
    allergens: ["gluten", "dairy", "eggs"],
    ingredients: ["Pancake batter", "Maple syrup", "Butter", "Berries"],
    variants: [],
    addons: [{ id: "a_icecream", name: "Ice cream scoop", priceDelta: 7000 }],
  },

  // Combos
  {
    id: "s7_m_combo_family",
    slug: "family-feast-combo",
    name: "Family Feast Combo",
    description: "2 pizzas + 1 pasta + 1 dessert + 4 drinks. Feeds 4–5.",
    categoryId: "cat_combos",
    price: 149000,
    discountPrice: 129000,
    imageUrl: img("1504674900247-0877df9cc836"),
    diet: "veg",
    rating: 4.7,
    ratingCount: 88,
    prepMinutes: 30,
    tags: ["bestseller"],
    allergens: ["gluten", "dairy"],
    ingredients: ["2 regular pizzas", "1 pasta", "1 dessert", "4 soft drinks"],
    variants: [],
    addons: [],
  },
  {
    id: "s7_m_combo_platter",
    slug: "sharing-platter",
    name: "Sharing Platter",
    description:
      "Skewers, fried chicken, samosas, fries and dips for the table.",
    categoryId: "cat_combos",
    price: 99000,
    imageUrl: img("1466978913421-dad2ebd01d17"),
    diet: "nonveg",
    rating: 4.6,
    ratingCount: 64,
    prepMinutes: 25,
    tags: [],
    allergens: ["gluten", "dairy", "eggs"],
    ingredients: [
      "Chicken skewers",
      "Fried chicken",
      "Samosas",
      "Fries",
      "Dips",
    ],
    variants: [],
    addons: [],
  },
  {
    id: "s7_m_combo_steak",
    slug: "steak-pasta-combo",
    name: "Steak & Pasta Combo",
    description: "Grilled steak, creamy pasta, garlic bread and a mocktail.",
    categoryId: "cat_combos",
    price: 119000,
    imageUrl: img("1600891964092-4316c288032e"),
    diet: "nonveg",
    rating: 4.8,
    ratingCount: 57,
    prepMinutes: 28,
    tags: ["chef"],
    allergens: ["gluten", "dairy"],
    ingredients: ["Steak", "Creamy pasta", "Garlic bread", "Mocktail"],
    variants: [],
    addons: [],
  },

  // Sold-out demo state
  {
    id: "s7_m_dessert_mochi",
    slug: "mango-mochi-ice-cream",
    name: "Mango Mochi Ice Cream",
    description: "Chewy mochi shell, mango ice cream centre (3 pcs).",
    categoryId: "cat_desserts",
    price: 26000,
    imageUrl: img("1563805042-7684c019e1cb"),
    diet: "veg",
    rating: 4.5,
    ratingCount: 41,
    prepMinutes: 5,
    tags: [],
    allergens: ["dairy"],
    ingredients: ["Mochi", "Mango ice cream"],
    variants: [],
    addons: [],
    soldOut: true,
  },
]

// ────────────────────────────────────────────────────────────────────────
// Offers, reviews, loyalty, addresses, notifications
// ────────────────────────────────────────────────────────────────────────

export const storefrontOffers: StorefrontOffer[] = [
  {
    id: "off_welcome20",
    title: "20% off your first order",
    description: "Up to ৳200 off on orders above ৳400.",
    code: "WELCOME20",
    valueType: "percent",
    value: 20,
    maxDiscountMinor: 20000,
    minOrderMinor: 40000,
    imageUrl: img("1513104890138-7c749659a591", 600),
  },
  {
    id: "off_flat150",
    title: "৳150 off big orders",
    description: "Flat ৳150 off on orders above ৳800.",
    code: "FLAT150",
    valueType: "fixed",
    value: 15000,
    minOrderMinor: 80000,
    imageUrl: img("1504674900247-0877df9cc836", 600),
  },
  {
    id: "off_biryani10",
    title: "Biryani nights — 10% off",
    description: "10% off biryani and rice bowls above ৳500.",
    code: "BIRYANI10",
    valueType: "percent",
    value: 10,
    maxDiscountMinor: 15000,
    minOrderMinor: 50000,
    imageUrl: img("1589302168068-964664d93dc0", 600),
  },
  {
    id: "off_free_dessert",
    title: "Free dessert over ৳1,200",
    description: "A free Classic Tiramisu on orders above ৳1,200.",
    code: "FREEDESSERT",
    valueType: "freebie",
    value: 0,
    minOrderMinor: 120000,
    imageUrl: img("1551024506-0bccd828d307", 600),
  },
  {
    id: "off_family_combo",
    title: "Family Feast — save ৳200",
    description: "The Family Feast Combo is ৳200 off this week.",
    valueType: "fixed",
    value: 0,
    imageUrl: img("1504674900247-0877df9cc836", 600),
  },
  {
    id: "off_brunch",
    title: "Weekend brunch for two",
    description: "Pancakes + 2 lattes for ৳399 on weekends.",
    valueType: "fixed",
    value: 0,
    imageUrl: img("1567620905732-2d1ec7ab7445", 600),
  },
]

const daysAgo = (d: number, h = 0) =>
  new Date(Date.now() - d * 86_400_000 - h * 3_600_000).toISOString()

export const storefrontReviews: StorefrontReview[] = [
  {
    id: "rev_1",
    itemId: null,
    author: "Sakib H.",
    rating: 5,
    text: "The biryani is the real deal — dum aroma, juicy chicken, generous portion. Delivery was quick too.",
    createdAt: daysAgo(1, 3),
  },
  {
    id: "rev_2",
    itemId: null,
    author: "Nusrat J.",
    rating: 5,
    text: "Dined in with the family. QR ordering from the table was smooth and the staff were attentive.",
    createdAt: daysAgo(2, 6),
  },
  {
    id: "rev_3",
    itemId: "s7_m_pizza_margherita",
    author: "Rohan A.",
    rating: 4,
    text: "Proper wood-fired crust. Would love a spicier option on the menu.",
    createdAt: daysAgo(3),
  },
  {
    id: "rev_4",
    itemId: "s7_m_burger_classic",
    author: "Farhana K.",
    rating: 5,
    text: "Smash burger done right — crispy edges, soft bun, not greasy.",
    createdAt: daysAgo(4, 2),
  },
  {
    id: "rev_5",
    itemId: null,
    author: "Tanvir I.",
    rating: 4,
    text: "Loyalty stamps actually add up. Redeemed a free brownie last week.",
    createdAt: daysAgo(5, 8),
  },
  {
    id: "rev_6",
    itemId: "s7_m_biryani_chicken",
    author: "Maria S.",
    rating: 5,
    text: "Best Hyderabadi biryani in Dhanmondi right now. Raita was fresh.",
    createdAt: daysAgo(6, 4),
  },
  {
    id: "rev_7",
    itemId: "s7_m_pasta_mushroom",
    author: "Imran H.",
    rating: 4,
    text: "Creamy and well seasoned. Garlic bread is worth adding.",
    createdAt: daysAgo(8, 1),
  },
  {
    id: "rev_8",
    itemId: null,
    author: "Sadia R.",
    rating: 3,
    text: "Food was good but the Friday rush slowed delivery a bit.",
    createdAt: daysAgo(9, 5),
  },
]

export const storefrontLoyalty: StorefrontLoyaltyAccount = {
  visitsCompleted: 6,
  target: 10,
  lifetimeVisits: 24,
  pendingVisit: false,
  reservedOrderId: null,
  redeemedRewardIds: [],
}

export const storefrontRewards: StorefrontReward[] = [
  {
    id: "rw_free_dessert",
    title: "Free Dessert",
    description: "Any dessert up to ৳250 on your next order.",
    stampsRequired: 10,
  },
  {
    id: "rw_10_off",
    title: "10% Off",
    description: "10% off your next order, up to ৳300.",
    stampsRequired: 10,
  },
  {
    id: "rw_free_drink",
    title: "Free Drink",
    description: "Any regular drink on the house.",
    stampsRequired: 10,
  },
]

export const storefrontAddresses: StorefrontAddress[] = [
  {
    id: "addr_1",
    label: "Home",
    line1: "Flat 4B, House 22, Road 3",
    area: "Dhanmondi",
    city: "Dhaka",
    instructions: "Call on arrival — 2nd gate, blue building.",
  },
  {
    id: "addr_2",
    label: "Work",
    line1: "Level 8, Bengal Tower",
    area: "Gulshan 1",
    city: "Dhaka",
  },
]

export const storefrontNotifications: StorefrontNotification[] = [
  {
    id: "ntf_1",
    kind: "order",
    title: "Order ORD-1001 delivered",
    body: "Enjoy! Rate your order to help other diners.",
    createdAt: daysAgo(2),
    read: false,
  },
  {
    id: "ntf_2",
    kind: "loyalty",
    title: "2 stamps to a free dessert",
    body: "You're at 6/10 visits — dine in or order again to keep the streak.",
    createdAt: daysAgo(3),
    read: false,
  },
  {
    id: "ntf_3",
    kind: "offer",
    title: "Weekend brunch for two",
    body: "Pancakes + 2 lattes for ৳399 this weekend.",
    createdAt: daysAgo(4),
    read: false,
  },
  {
    id: "ntf_4",
    kind: "order",
    title: "Order ORD-1002 ready for pickup",
    body: "Your Hyderabadi Chicken Biryani was picked up on time.",
    createdAt: daysAgo(5),
    read: true,
  },
  {
    id: "ntf_5",
    kind: "offer",
    title: "WELCOME20 still available",
    body: "Get 20% off up to ৳200 on your next order.",
    createdAt: daysAgo(6),
    read: true,
  },
]

// ────────────────────────────────────────────────────────────────────────
// Seeded past orders
// ────────────────────────────────────────────────────────────────────────

export const storefrontPastOrders: StorefrontOrder[] = [
  {
    id: "ord_seed_1001",
    publicReference: "ORD-1001",
    mode: "delivery",
    placedAt: daysAgo(2),
    deliveryAddress: "Flat 4B, House 22, Road 3, Dhanmondi, Dhaka",
    customer: { name: "Guest", phone: "+880 1711-000000" },
    lines: [
      {
        id: "ol_1001_1",
        itemId: "s7_m_pizza_margherita",
        slug: "margherita-pizza",
        name: "Margherita Pizza",
        imageUrl: img("1565299624946-b28f40a0ae38", 200),
        variantName: "Large",
        addonNames: [],
        unitPrice: 56000,
        quantity: 1,
        lineTotal: 56000,
      },
      {
        id: "ol_1001_2",
        itemId: "s7_m_pasta_mushroom",
        slug: "creamy-mushroom-pasta",
        name: "Creamy Mushroom Pasta",
        imageUrl: img("1596797038530-2c107229654b", 200),
        variantName: "Regular",
        addonNames: [],
        unitPrice: 34000,
        quantity: 1,
        lineTotal: 34000,
      },
    ],
    subtotal: 90000,
    discount: 0,
    tax: 4500,
    deliveryFee: 0,
    total: 94500,
    promoCode: null,
    paymentMethod: "card",
    rating: 4,
  },
  {
    id: "ord_seed_1002",
    publicReference: "ORD-1002",
    mode: "pickup",
    placedAt: daysAgo(5),
    customer: { name: "Guest", phone: "+880 1711-000000" },
    lines: [
      {
        id: "ol_1002_1",
        itemId: "s7_m_biryani_chicken",
        slug: "hyderabadi-chicken-biryani",
        name: "Hyderabadi Chicken Biryani",
        imageUrl: img("1589302168068-964664d93dc0", 200),
        variantName: "Regular",
        addonNames: ["Extra raita"],
        unitPrice: 41000,
        quantity: 2,
        lineTotal: 82000,
      },
    ],
    subtotal: 82000,
    discount: 0,
    tax: 4100,
    deliveryFee: 0,
    total: 86100,
    promoCode: null,
    paymentMethod: "cash",
    rating: 5,
  },
  {
    id: "ord_seed_1003",
    publicReference: "ORD-1003",
    mode: "dine_in",
    tableLabel: "Table 5",
    placedAt: daysAgo(9),
    lines: [
      {
        id: "ol_1003_1",
        itemId: "s7_m_starter_fried_chicken",
        slug: "crispy-fried-chicken",
        name: "Crispy Fried Chicken",
        imageUrl: img("1562967914-608f82629710", 200),
        variantName: "3 pieces",
        addonNames: [],
        unitPrice: 26000,
        quantity: 1,
        lineTotal: 26000,
      },
      {
        id: "ol_1003_2",
        itemId: "s7_m_burger_classic",
        slug: "classic-cheese-burger",
        name: "Classic Cheese Burger",
        imageUrl: img("1568901346375-23c9450c58cd", 200),
        variantName: "Single patty",
        addonNames: ["Crispy onion rings"],
        unitPrice: 36000,
        quantity: 1,
        lineTotal: 36000,
      },
      {
        id: "ol_1003_3",
        itemId: "s7_m_dessert_brownie",
        slug: "chocolate-fudge-brownie",
        name: "Chocolate Fudge Brownie",
        imageUrl: img("1563805042-7684c019e1cb", 200),
        variantName: undefined,
        addonNames: [],
        unitPrice: 22000,
        quantity: 1,
        lineTotal: 22000,
      },
    ],
    subtotal: 84000,
    discount: 0,
    tax: 4200,
    deliveryFee: 0,
    total: 88200,
    promoCode: null,
    paymentMethod: "online",
    rating: null,
  },
]

// ────────────────────────────────────────────────────────────────────────
// Lookups
// ────────────────────────────────────────────────────────────────────────

export function storefrontCategoryById(id: string) {
  return storefrontCategories.find((c) => c.id === id) ?? null
}

export function storefrontItemBySlug(slug: string) {
  return storefrontMenuItems.find((m) => m.slug === slug) ?? null
}

export function storefrontItemsByCategory(categoryId: string) {
  return storefrontMenuItems.filter((m) => m.categoryId === categoryId)
}
