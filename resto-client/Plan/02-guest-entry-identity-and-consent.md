# 02 — Guest Entry, QR/NFC, Identity, and Consent

## Target

Reliably recognize the entry point and anonymous browser while protecting guests from forged table context, invasive tracking, and accidental identity merges.

## Requirements

- Validate an opaque server-managed QR/NFC entry token before assigning venue or table context.
- Create a privacy-aware anonymous visitor identity that does not block guests when storage is unavailable.
- Separate visitor, visit, and table-session identities.
- Allow explicit, verified progression from anonymous visitor to customer account.
- Give guests consent, reset, export, and deletion/anonymization controls appropriate to their identity.

## Entry model

Each printed QR and NFC tag resolves to a controlled short URL such as `/e/{public_token}`. The server maps that opaque, revocable token to an `entry_point_id`, `venue_id`, `branch_id`, optional `table_id`, campaign, status, and validity rules.

Never encode trusted price, discount, table number, or permissions directly in editable query parameters.

## Visitor and session model

- On first eligible visit, generate a random UUID (`visitor_id`) and store it in first-party local storage.
- Also issue a signed, secure first-party cookie containing or referencing the anonymous identity so the server does not trust local storage alone.
- Create a new `visit_id` for meaningful entry sessions, not for every page view.
- Create or join a `table_session_id` only after entry token validation and table-session rules pass.
- Attach `entry_point_id`, channel (`qr`, `nfc`, `direct`, `social`, `search`, `campaign`), referrer/UTM data, and timestamps.
- If storage is unavailable, continue with an ephemeral session; ordering must not fail solely because tracking cannot persist.

## Identity progression

```text
Anonymous visitor
  → optional phone/email verification
  → account/customer profile
  → explicit claim of eligible anonymous visits/orders
```

- Do not automatically merge profiles solely because names or devices match.
- Claiming requires proof tied to the order/contact method or an authenticated account.
- Shared devices must support “not you,” sign-out, and clearing local guest identity.
- Sensitive history is never shown based only on the local UUID.

## Consent and privacy requirements

- Essential storage covers cart, security, order continuity, and table session.
- Analytics/marketing storage follows applicable consent policy and region configuration.
- Explain what anonymous visitor recognition does in plain language.
- Store consent version, categories, timestamp, source, and withdrawal.
- Provide account export/deletion and anonymous reset pathways.
- Apply retention windows separately to security logs, analytics, visits, and financial records.

## Routes and screens

- `/e/[token]`: validates entry and redirects to canonical venue experience.
- `/welcome`: optional first-visit introduction and consent.
- `/privacy`: full privacy and tracking explanation.
- `/identity`: guest/account status, reset, claim, sign-in/create account.
- Admin: `/admin/settings/entry-points`, `/admin/settings/privacy`.

## Data requirements

- `EntryPoint`: ID, public token hash, type, branch/table, label, campaign, status, expiry, last-seen, replacement chain.
- `Visitor`: anonymous ID, first/last seen, consent state, merged/blocked flags; avoid unnecessary PII.
- `Visit`: visitor, branch, entry point, table session, channel, timestamps, device class, consented attribution.
- `IdentityLink`: visitor/customer link, verification method, confidence/source, linked by, linked at, revocation.

## Admin capabilities

- Generate printable QR assets and NFC target URLs.
- Name, activate, deactivate, rotate, replace, and test entry points.
- Detect a tag assigned to the wrong table before activation.
- View scans/taps, successful landings, invalid tokens, and conversion by entry point.
- Report lost/stolen tags and revoke without changing the table record.

## Edge cases

- Expired, revoked, malformed, or unknown token.
- QR copied and opened outside the venue.
- Multiple guests at one table with separate carts or a shared bill.
- One device scans two tables during an open session.
- Browser storage cleared or private browsing enabled.
- Guest signs in after ordering.
- Tag physically moved to another table.

## Implementation plan

1. Define token format, hashed storage, activation/revocation, and entry-point administration.
2. Implement server-verified anonymous session plus local visitor continuity and consent state.
3. Create visit/table-session attribution and conflict rules.
4. Add explicit identity-link/claim workflows and privacy controls.
5. Instrument entry success/failure and test copied, forged, expired, moved-tag, and storage-disabled cases.

## Acceptance criteria

- First visit produces a valid random UUID locally and a server-verifiable anonymous session.
- Reload preserves the visitor and cart; a new visit can be distinguished according to session rules.
- Forging `?table=12` cannot create a trusted Table 12 order.
- Deactivating an entry point immediately blocks new table attribution while providing a useful guest fallback.
- Guests can browse/order when nonessential consent is declined.
- Identity claim never exposes another person’s order history.
