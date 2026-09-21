# `/api/customers/:customerId/contacts` — API Reference

Base path: `/api/customers/:customerId/contacts`
Folder: `app/api/customers/[customerId]/contacts/`

## Endpoints in this folder: 2

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../../../README.md).

### `GET /api/customers/:customerId/contacts` — List contacts

- **Purpose:** Returns all contact channels (phone, email, WhatsApp, etc.) for the customer, primary-first then alphabetical by type.
- **Source file:** `app/api/customers/[customerId]/contacts/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "string",
        "customerId": "string",
        "type": "phone|email|whatsapp|other",
        "value": "string",
        "isPrimary": false,
        "verified": false,
        "verifiedAt": "ISO8601|null",
        "createdAt": "ISO8601"
      }
    ]
  }
  ```
- **Errors:** _none beyond standard `withApi` errors_

### `POST /api/customers/:customerId/contacts` — Add a contact channel

- **Purpose:** Attaches a new phone/email/WhatsApp/other channel to the customer. Returns 409 on uniqueness violation (one `(customerId, type, value)` per row). When `verified: true`, sets `verifiedAt = now()`.
- **Source file:** `app/api/customers/[customerId]/contacts/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):**
  ```json
  {
    "type": "phone | email | whatsapp | other",
    "value": "string (1..200)",
    "isPrimary": "boolean (default false)",
    "verified": "boolean (default false)"
  }
  ```
- **Response — 201:**
  ```json
  {
    "success": true,
    "data": {
      "id": "string",
      "customerId": "string",
      "type": "phone|email|whatsapp|other",
      "value": "string",
      "isPrimary": false,
      "verified": false,
      "verifiedAt": "ISO8601|null",
      "createdAt": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `400 VALIDATION_ERROR` — invalid body
  - `409 CONFLICT` — identical `(type, value)` already exists for this customer
