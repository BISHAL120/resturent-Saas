# 03 — Storefront and Restaurant Discovery

## Target

Create a fast, welcoming restaurant website that converts table visitors into orders and public visitors into visits, reservations, calls, directions, or pickup orders.

## Page structure

### Contextual home `/`

1. Compact brand/header with branch and language.
2. Hero with high-quality food/venue visual, current open state, and primary CTA.
3. Contextual action row: View menu, Place order, Current order, Call staff, Get Wi-Fi.
4. Featured categories/items and current offers.
5. Restaurant story, dining promise, dietary support, and signature dishes.
6. Photos/atmosphere.
7. Testimonials or verified review summary.
8. Location, directions, hours, contact, reservation/call action.
9. Social profiles and user-generated content entry points.
10. Footer with policies, accessibility, allergens, and business information.

The action row changes by context. A validated table visit prioritizes Menu/Order/Help; a public visit prioritizes Menu/Reserve/Directions.

## Requirements

- Branch-aware content, hours, menu, contact details, ordering modes, and service notices.
- Open/closing soon/closed/holiday state computed in the branch timezone.
- SEO-ready metadata, canonical URLs, structured restaurant/menu/local business data, sitemap, and social previews.
- Content is manageable without a deployment.
- Deep links preserve safe entry and campaign context through navigation.
- Phone, map, WhatsApp/message, and social links are configurable and tracked with consent.
- Images are responsive, compressed, lazy-loaded below the fold, and have editorial focal points.

## Routes

- `/` and optional `/[branch-slug]`
- `/about`
- `/locations` and `/locations/[branch-slug]`
- `/contact`
- `/gallery`
- `/hours`
- `/policies/[slug]`
- Menu/order/account routes are defined in their own modules.

## Content model

- Brand: name, logo, colors, tone, SEO defaults.
- Branch: address, coordinates, contacts, hours, closures, amenities, dining modes.
- Page/section: locale, status, schedule, content blocks, CTA, media, ordering.
- Testimonial/review highlight: source, rating, author display permission, URL, verification, publication state.
- Announcement: severity, audience, start/end, branch scope, dismiss behavior.

## Interactions and analytics

- Track hero CTA, menu CTA, directions, call, reservation, social, offer, and Wi-Fi intent.
- Keep analytics event naming stable: `storefront_viewed`, `cta_selected`, `location_opened`, `phone_clicked`, `social_opened`.
- Do not block page rendering on analytics.

## Performance targets

- Core page usable quickly on mid-range mobile and slow 4G.
- Set explicit performance budgets for JavaScript, images, fonts, and third-party scripts.
- Cache public content with controlled revalidation; operational state such as availability and open status stays fresh.

## Admin capabilities

- Preview draft by branch, language, and device size.
- Publish/schedule/revert content with author and revision history.
- Manage hours, closures, contact/social links, SEO, announcements, and featured items.
- Broken-link and missing-required-content warnings before publish.

## Implementation plan

1. Define branch-aware content contracts, route metadata, and editorial permissions.
2. Build the storefront shell, contextual hero/action row, and essential restaurant information.
3. Add modular story, featured menu, gallery, review, social, and location sections.
4. Build preview/publish/schedule/revision workflows.
5. Validate SEO, accessibility, performance budgets, and failure of optional third-party content.

## Acceptance criteria

- A table guest reaches the menu in one prominent action.
- A public guest can confirm location, current open state, hours, contact, and menu without signing in.
- Closed branches present next-open time and only permitted ordering/reservation actions.
- Social and map links open correct configured destinations.
- Search/social previews use branch-appropriate title, description, and image.
- Storefront remains functional if analytics or social embeds fail.
