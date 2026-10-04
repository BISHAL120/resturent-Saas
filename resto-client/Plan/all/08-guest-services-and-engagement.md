# 08 — Guest Services and Engagement

## Target

Make the storefront useful beyond ordering by providing controlled Wi-Fi access, service help, reviews, feedback, social discovery, and restaurant information.

## Requirements

- Provide branch-configurable guest utilities without delaying the core menu/order experience.
- Protect Wi-Fi credentials and other secrets from static output and logs.
- Support both private feedback resolution and honest external review links.
- Keep social/review embeds optional, lightweight, and failure-isolated.
- Attach table/order/customer context only when authorized and necessary.

## Wi-Fi access

- A prominent “Get Wi-Fi” action can show network name and password after configured conditions.
- Conditions may include valid in-venue entry, accepted terms, staff approval, order, or none; consent to marketing must not be mandatory unless legally valid.
- Password is fetched on demand, not embedded in static HTML, analytics, QR code, or client bundle.
- Optional copy actions and platform-supported join guidance.
- Staff can rotate credentials and schedule visibility by branch.
- Access event stores minimal operational data; never log the password value.

## Reviews and testimonials

- Show curated or provider-sourced review summary with source and freshness.
- “Leave a review” can route to configured external platforms.
- Ask for internal feedback consistently; do not selectively divert unhappy guests in a deceptive review-gating pattern.
- Internal feedback supports rating, structured topics, optional comment/contact permission, branch/order context, and follow-up status.
- Public testimonials require publication rights/moderation.

## Social and community

- Configurable Instagram, Facebook, TikTok, YouTube, X, WhatsApp, or other profiles.
- Track outbound clicks only under appropriate analytics consent.
- Prefer static previews over heavy third-party embeds; embeds must not block the page.
- Campaign hashtags, photo prompts, events, and featured community content are content-managed.

## Restaurant utilities

- Call/message restaurant.
- Directions and map handoff.
- Hours, holiday closures, parking, accessibility, prayer/family facilities, payment methods, dietary policy, and contact.
- Service request entry for verified table visits.
- Lost-and-found or support contact form with spam protection.

## Routes/screens

- `/wifi`
- `/reviews`
- `/feedback`
- `/social`
- `/help`
- Admin: `/admin/guest-services`, `/admin/feedback`, `/admin/reviews`.

## Data and operations

- `WifiCredentialVersion`: encrypted secret reference, branch, activation window, rotated by/at.
- `Feedback`: rating, topics, comment, customer/visitor/order/table context, permission to contact, status, assignee.
- `ReviewLink`: provider, branch, destination, active schedule.
- `SocialProfile`: platform, URL/handle, branch scope, sort order, status.
- Feedback workflow: new → acknowledged → investigating → resolved/closed, with private staff notes.

## Implementation plan

1. Define branch settings and permission/visibility rules for each utility.
2. Implement protected on-demand Wi-Fi retrieval and public restaurant utilities.
3. Build feedback capture and staff resolution workflow.
4. Add moderated review/testimonial and configured social destinations.
5. Test secret leakage, abuse limits, broken providers, and privacy/consent behavior.

## Acceptance criteria

- Wi-Fi password is never present in public static output or analytics events.
- Unauthorized/out-of-context access follows branch policy and gives a useful next action.
- Guests can submit private feedback without creating an account.
- External review/social links use approved configured URLs and safe link handling.
- Staff can see, assign, respond to, and close feedback while preserving audit history.
- A failed third-party review/social integration does not break menu or ordering.
