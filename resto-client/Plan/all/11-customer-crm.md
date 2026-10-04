# 11 — Customer CRM

## Target

Build a unified, permission-aware customer view that connects consented identity, visits, orders, feedback, loyalty, and communications while keeping anonymous activity appropriately limited.

## Requirements

- Preserve anonymous, identified, and authenticated identity states without unsafe automatic merges.
- Provide a complete authorized history with links to source modules.
- Keep consent, sensitive preferences, private notes, and exports tightly scoped.
- Make segmentation reproducible and communication consent-aware.
- Support governed merge, unlink, export, deletion, and anonymization workflows.

## Customer types

- Anonymous visitor: pseudonymous ID and permitted behavioral/operational context.
- Identified guest: verified phone/email attached to limited service interactions.
- Registered account/customer: authenticated profile with preferences and history.
- Business/VIP/manual segments are attributes or segments, not separate identity silos.

## Customer profile

- Identity and verified contacts.
- Consent and communication preferences with source/version/time.
- First/last visit, visit count, preferred branch/daypart, order count, spend, AOV.
- Orders, receipts, refunds, cancellations, reservations, no-shows.
- Loyalty ledger, offers claimed/redeemed, gift credit if introduced.
- Feedback, complaints, service recovery, staff notes with visibility classification.
- Dietary preferences and allergen statements clearly marked as customer-provided and access restricted.
- Tags/segments, acquisition source, account/visitor links, data requests, audit trail.

## Identity resolution

- Deterministic verified links take priority.
- Possible duplicates are suggested, never silently merged.
- Merge preview shows conflicting fields, orders, loyalty, consent, and irreversible consequences.
- Merge requires permission and audit; retain redirect/tombstone to prevent split history.
- Unmerge is supported where technically/legal possible through preserved provenance.

## Search and segmentation

- Search by permitted identifiers, order reference, contact, name, loyalty ID.
- Filters: status, branch, visit/spend recency, order behavior, loyalty tier, consent, feedback, segment.
- Dynamic segments store versioned rules; static segments store membership changes.
- Sensitive filters/exports require elevated permission.

## Communication guardrails

- Transactional and marketing communication are classified separately.
- Suppression, unsubscribe, quiet hours, frequency caps, regional rules, and branch scope apply at send time.
- Message content and delivery results are retained according to policy.
- Private staff notes never appear to guests or marketing exports.

## Routes/screens

- `/admin/customers`
- `/admin/customers/[id]`
- `/admin/customers/segments`
- `/admin/customers/duplicates`
- `/admin/customers/data-requests`

## Implementation plan

1. Build customer/visitor link model, profile projection, provenance, and field classification.
2. Add timeline/search/filter with server-scoped access.
3. Add deterministic claim/link and reviewed duplicate merge workflow.
4. Add versioned segments, communication guardrails, exports, and data requests.
5. Test shared devices, cross-branch access, merge conflicts, deletion, and consent changes.

## Acceptance criteria

- A customer profile drills into the exact source order/visit/payment/feedback record.
- Anonymous UUID alone cannot reveal sensitive customer history.
- Merge cannot discard consent provenance, loyalty ledger, or financial history.
- Deletion/anonymization honors legal financial retention while removing unlinkable personal data.
- Segment counts are reproducible from the saved rule version.
- Exports and contact actions enforce role, field, branch, and consent scope server-side.
