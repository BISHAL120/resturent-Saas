/**
 * Storefront storage namespaces.
 *
 * `storefront-` is the shared namespace for every storefront variant
 * session. `store7-` is the legacy namespace used before the shared core
 * extraction — readers fall back to it once so existing sessions keep
 * their cart, orders, favourites and loyalty progress.
 */

export const STOREFRONT_STORAGE_PREFIX = "storefront-"

export const LEGACY_STOREFRONT_PREFIX = "store7-"
