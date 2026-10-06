/**
 * Storefront chrome strings — a deliberately tiny two-locale dictionary.
 * Content (dish names, descriptions) stays English for now; this only
 * demonstrates the language switcher without a full i18n layer.
 */

export type Locale = "en" | "bn"

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  bn: "বাংলা",
}

const DICTIONARY: Record<Locale, Record<string, string>> = {
  en: {
    "nav.home": "Home",
    "nav.menu": "Menu",
    "nav.orders": "Orders",
    "nav.loyalty": "Loyalty",
    "nav.profile": "Profile",
    "cta.viewCart": "View cart",
    "cta.add": "Add",
    "cta.addToCart": "Add to cart",
    "cta.checkout": "Checkout",
    "cta.placeOrder": "Place order",
    "cta.callWaiter": "Call waiter",
    "cta.viewAll": "View all",
    "cta.reorder": "Reorder",
    "cta.retry": "Try again",
    "home.categories": "What are you craving?",
    "home.offers": "Offers & combos",
    "home.bestSellers": "Best sellers",
    "home.trending": "Someone just ordered…",
    "home.loyalty": "Your loyalty card",
    "home.newsletter": "Get offers in your inbox",
    "home.quickActions": "At your service",
    "guest.label": "Guest",
    "table.label": "Dine-in",
    "empty.cart": "Your cart is empty",
    "empty.orders": "No orders yet",
    "empty.favorites": "Nothing saved yet",
  },
  bn: {
    "nav.home": "হোম",
    "nav.menu": "মেনু",
    "nav.orders": "অর্ডার",
    "nav.loyalty": "লয়্যালটি",
    "nav.profile": "প্রোফাইল",
    "cta.viewCart": "কার্ট দেখুন",
    "cta.add": "যোগ করুন",
    "cta.addToCart": "কার্টে যোগ করুন",
    "cta.checkout": "চেকআউট",
    "cta.placeOrder": "অর্ডার করুন",
    "cta.callWaiter": "ওয়েটার ডাকুন",
    "cta.viewAll": "সব দেখুন",
    "cta.reorder": "আবার অর্ডার",
    "cta.retry": "আবার চেষ্টা করুন",
    "home.categories": "কী খেতে চান?",
    "home.offers": "অফার ও কম্বো",
    "home.bestSellers": "বেস্ট সেলার",
    "home.trending": "এইমাত্র কেউ অর্ডার করেছেন…",
    "home.loyalty": "আপনার লয়্যালটি কার্ড",
    "home.newsletter": "অফার পেতে ইমেইল দিন",
    "home.quickActions": "আপনার সেবায়",
    "guest.label": "অতিথি",
    "table.label": "ডাইন-ইন",
    "empty.cart": "আপনার কার্ট খালি",
    "empty.orders": "এখনো কোনো অর্ডার নেই",
    "empty.favorites": "এখনো কিছু সেভ করা হয়নি",
  },
}

export function translate(locale: Locale, key: string): string {
  return DICTIONARY[locale][key] ?? DICTIONARY.en[key] ?? key
}
