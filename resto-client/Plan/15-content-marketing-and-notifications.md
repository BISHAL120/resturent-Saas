# 15 — Content, Marketing, and Notifications

## Target

Let authorized staff keep the restaurant experience current and run measurable, consent-compliant campaigns without engineering deployments.

## Requirements

- Version and scope content by brand, branch, locale, schedule, and publication state.
- Separate transactional, operational, and marketing notifications.
- Enforce consent, suppression, quiet hours, caps, and deduplication at delivery time.
- Preserve the exact content, audience rule, and offer version used by a campaign.
- Provide measurable but clearly defined consent-aware attribution.

## Content management

- Manage storefront pages, modular sections, media, announcements, hours, SEO, locations, FAQs, policies, social/review links.
- Draft, preview, publish, schedule, archive, and roll back versioned content.
- Branch and locale inheritance with explicit overrides.
- Media library with usage references, alt text, crop/focal point, attribution, status, and size validation.
- Menu catalog remains its own operational module but can expose curated references in content blocks.

## Campaigns

- Campaign objective, audience/segment, branches, channels, content, offer, start/end, budget/caps, attribution window.
- Channels may include in-site banner, account offer inbox, email, SMS, push later, and printable QR campaign entry.
- Preview audience estimate and exclusions before launch.
- Suppression, consent, quiet hours, frequency caps, provider limits, and duplicate prevention evaluated at send time.
- Pause/cancel and retain exact content/rule version used for each delivery.

## Notifications

### Transactional

- Order submitted/accepted/ready/completed/cancelled.
- Payment receipt/failure/refund.
- Reservation confirmation/reminder/change/cancellation.
- Account verification/security and data-request updates.

### Operational

- New/late order, service request, stock alert, payment mismatch, schedule exception, failed integration.

### Marketing

- Offers, events, win-back, loyalty reminders only with valid consent and policy.

## Delivery architecture

- Event/outbox creates notification job after durable business transaction.
- Template is versioned by event, channel, locale, organization/branch.
- Deduplication key prevents repeated sends.
- Provider adapter captures queued, sent, delivered, failed, bounced, complained, clicked where lawful.
- Retry transient errors with backoff; permanent failures suppress appropriately.
- Secrets and provider credentials stay server-side.

## Attribution

- Campaign → entry/visit → cart → order linkage uses stable IDs and consent-aware rules.
- Report delivered, engaged, converted, revenue, discount cost, and incremental interpretation carefully.
- Do not claim causation from simple last-click attribution.

## Routes/screens

- `/admin/content/pages`
- `/admin/content/media`
- `/admin/content/announcements`
- `/admin/marketing/campaigns`
- `/admin/marketing/templates`
- `/admin/notifications/log`
- `/admin/settings/channels`

## Implementation plan

1. Build versioned content/media models and branch/locale preview-publish workflows.
2. Add outbox-driven transactional and operational notification templates/logs.
3. Add segments, campaigns, consent suppression, scheduling, and delivery adapters.
4. Add offer/entry attribution and governed reporting.
5. Test duplicate prevention, unsubscribe timing, scheduling timezones, provider failure, and rollback.

## Acceptance criteria

- Draft content cannot appear publicly without publish permission/action.
- Scheduled publish/send uses branch timezone and handles cancellation.
- Unsubscribed/suppressed recipients are excluded from marketing at send time.
- Transactional messages are not incorrectly suppressed by marketing unsubscribe.
- Retried jobs do not send duplicates for the same event/channel/recipient.
- Campaign report traces results to defined attribution rules and source records.
