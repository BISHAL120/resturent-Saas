# `/api/customers/:customerId/identity-links` — API Reference

Base path: `/api/customers/:customerId/identity-links`
Folder: `app/api/customers/[customerId]/identity-links/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `POST /api/customers/:customerId/identity-links` — Link a visitor to a customer

- **Purpose:** Records that an anonymous `visitorId` has been proven to belong to this customer (e.g. via phone-OTP, email-OTP, or a receipt-token link). Writes an audit-log entry. Returns 409 if the link already exists.
- **Source file:** `app/api/customers/[customerId]/identity-links/route.ts`
- **Identity headers:** none required (the trusted actor used for audit is read from headers)
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "visitorId": "string (required)",
    "method": "phone_verify | email_verify | receipt_token | order_proof",
    "proof": { "anyKey": "anyValue" },
    "linkedByType": "visitor | customer | staff (default customer)",
    "linkedById": "string (optional)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "customerId": "string",
      "visitorId": "string",
      "method": "phone_verify|email_verify|receipt_token|order_proof",
      "proof": "object|null",
      "linkedByType": "visitor|customer|staff",
      "linkedById": "string|null",
      "linkedAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `409 CONFLICT` — link for that visitor already exists
