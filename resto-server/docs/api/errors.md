# Error catalogue

| Code | HTTP | Meaning |
|---|---:|---|
| `VALIDATION_ERROR` | 400 | Body, query or params failed the contract schema; `details.fields` maps field → message |
| `UNAUTHENTICATED` | 401 | No session, expired session, or invalid credentials |
| `FORBIDDEN` | 403 | Not a member, inactive member pending approval, wrong role, or cross-origin mutation |
| `SUBSCRIPTION_INACTIVE` | 403 | The workspace has no usable subscription row |
| `SUBSCRIPTION_EXPIRED` | 403 | Subscription expired beyond grace: reads/auth/billing stay open, staff mutations are blocked |
| `TENANT_NOT_FOUND` | 404 | Host has no active workspace |
| `NOT_FOUND` | 404 | Record missing, or belongs to another tenant |
| `GONE` | 410 | A previously valid credential (for example a table QR token) was revoked or rotated |
| `STATE_CONFLICT` | 409 | Illegal transition, closed session, concurrent change (retry) |
| `DUPLICATE` | 409 | Unique constraint (slug, label, reference, …) |
| `IDEMPOTENCY_CONFLICT` | 409 | Same idempotency key with a different body |
| `PAYLOAD_TOO_LARGE` | 413 | Body over 64 KB |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | Missing or wrong `Content-Type` |
| `PAYMENT_PROVIDER_UNAVAILABLE` | 422 | Legacy order-payment provider path is unavailable |
| `BILLING_PROVIDER_UNAVAILABLE` | 503 | Subscription checkout is not configured (missing provider keys, public base URL or Paddle price id) |
| `RATE_LIMITED` | 429 | Rate limit exhausted; `retry-after` header is set |
| `INTERNAL` | 500 | Unexpected failure; the request id is logged, details are not exposed |

## Rules

- Error messages never include database errors, stack traces or another tenant's data.
- `details.fields` is safe to render next to form inputs.
- Clients should branch on `code`, not on the message.
