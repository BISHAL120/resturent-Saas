# 07 — Accounts, Loyalty, and Offers

## Target

Increase repeat visits and measurable retention through optional accounts, safe order-history claiming, loyalty, and offers without adding friction to first-time ordering.

## Requirements

### Accounts

- Anonymous browsing and permitted ordering remain available.
- Sign up/sign in with verified phone or email; social login is optional later.
- Passwordless or strong-password flow with rate limiting, expiry, and account recovery.
- Profile: display name, contacts, birthday optional, communication preferences, dietary preferences with disclaimers, favorite branch/items, language.
- Active sessions/devices can be viewed and revoked.
- Account deletion/export and contact/consent changes are self-service where legally allowed.

## Claiming anonymous activity

- After authentication, show only orders eligible to be claimed based on secure proof such as receipt token, verified contact, or an active signed order session.
- Guest explicitly confirms claim; show what will be connected.
- Linking is idempotent and audited.
- Do not merge another person’s visits from a shared table/device.
- Financial retention may preserve legally required order records while unlinking/anonymizing customer data.

## Loyalty model

- Use an append-only points ledger: earn, redeem, expire, adjust, reverse.
- Display available, pending, lifetime-earned, and expiring balances.
- Earning rules are versioned by branch, channel, spend/category/item, date, and customer segment.
- Points normally become available after payment/completion and reverse on refund according to policy.
- Manual adjustments require permission, reason, and audit.
- Prevent negative available balance unless a defined recovery policy exists.

## Offer model

- Types: fixed amount, percentage, item reward, bundle, loyalty redemption, first/repeat visit, birthday, campaign-specific.
- Eligibility: branch, channel, order mode, date/time, minimum spend, item/category, segment, new/returning state.
- Limits: per customer, visitor, account, device risk signal, order, campaign, and global budget.
- Combinability, priority, allocation, expiration, and refund/reversal rules are explicit.
- Claiming an offer and redeeming it are separate events.

## Customer screens

- `/account`
- `/account/orders`
- `/account/receipts/[id]`
- `/account/loyalty`
- `/account/offers`
- `/account/preferences`
- `/auth/sign-in`, `/auth/sign-up`, `/auth/verify`, `/auth/recover`

## Admin screens

- `/admin/marketing/offers`
- `/admin/loyalty/rules`
- `/admin/loyalty/ledger`
- Customer-level loyalty and offer history inside CRM.

## Fraud and safety

- Rate-limit verification, offer claims, and redemptions.
- Store rule evaluation evidence and risk reason without unnecessary surveillance.
- Server validates all eligibility at redemption.
- Flag suspicious activity for review; avoid automated account punishment without appeal/review path.

## Implementation plan

1. Implement secure optional account and contact-verification flows.
2. Add explicit proof-based anonymous order/visit claiming.
3. Build append-only loyalty ledger and versioned earning/redemption rules.
4. Add offer creation, eligibility, reservation, redemption, and reversal.
5. Test shared-device privacy, concurrency, refund reversal, limits, and abuse controls.

## Acceptance criteria

- A guest can order without creating an account.
- Account creation can safely claim an eligible current order without exposing unrelated history.
- Loyalty balance equals the sum of valid ledger entries and can be reconciled.
- Refunds reverse points/offers according to the versioned rule used at purchase.
- Expired, exhausted, ineligible, or non-combinable offers return a clear reason.
- Marketing consent is not bundled with account creation or essential service messages.
