# Guest email & SMS notifications

Guest-facing email and SMS are delivered from the pg-boss worker. This is
separate from the in-app staff notification module
(`src/modules/notifications/`): that module writes rows inside business
transactions, while this one enqueues outbound messages after the transaction
commits and delivers them asynchronously.

The server implementation lives in
[`resto-server/src/modules/messaging/`](./resto-server/src/modules/messaging/).

## Architecture

```text
order / reservation / payment service
        │  after commit: notifyGuest(...)
        ▼
  messaging module ── enqueue ──▶ pg-boss queue (messaging.email, messaging.sms)
                                        │
                                        ▼
                                  job worker
                                        │
                              render template + choose provider
                                        │
                        ┌───────────────┴───────────────┐
                        ▼                               ▼
                 EmailProvider                      SmsProvider
              console | smtp                    console | http
```

- `notifyGuest` never throws and never blocks the request. It resolves contact
  details from the order/reservation (plus any explicit input), skips channels
  with no contact, and enqueues one job per channel.
- Renders happen on the worker, so a retry re-renders deterministically.
- A provider failure throws inside the handler so pg-boss retries with the
  configured backoff and eventually dead-letters to `jobs.dead`.

## Providers

| Channel | Provider | Selected when | Behaviour |
| --- | --- | --- | --- |
| Email | `smtp` | `SMTP_HOST` and `SMTP_FROM` are set | Sends via `nodemailer`. |
| Email | `console` | otherwise | Logs masked recipient and subject. |
| SMS | `http` | `SMS_PROVIDER=http` and `SMS_HTTP_URL` is set | `POST` JSON `{to,from,text}` with `Authorization: Bearer <SMS_HTTP_API_KEY>`. |
| SMS | `console` | otherwise | Logs masked recipient and message length. |

`MESSAGING_ENABLED=false` stops enqueueing entirely. With no credentials the
demo keeps working and nothing leaves the process.

## Environment

Add these to `resto-server/.env` (see `.env.example`):

| Variable | Default | Meaning |
| --- | --- | --- |
| `MESSAGING_ENABLED` | `true` | Master switch for enqueueing guest messages. |
| `SMTP_HOST` | empty | SMTP host. Both host and from must be set to select SMTP. |
| `SMTP_PORT` | `587` | SMTP port. Mailpit uses `1025`. |
| `SMTP_SECURE` | `false` | `true` for implicit TLS (usually port 465). |
| `SMTP_USER` | empty | Optional SMTP username. |
| `SMTP_PASS` | empty | Optional SMTP password. |
| `SMTP_FROM` | empty | Envelope/from address, e.g. `orders@example.com`. |
| `SMS_PROVIDER` | `console` | `console` or `http`. |
| `SMS_HTTP_URL` | empty | Gateway endpoint that accepts `POST {to,from,text}`. |
| `SMS_HTTP_API_KEY` | empty | Sent as `Authorization: Bearer …`. |
| `SMS_HTTP_FROM` | empty | Sender id / originating number passed as `from`. |

## Templates

| Template | Used for | Data |
| --- | --- | --- |
| `order_confirmation` | guest order placed | `reference`, `name`, `totalMinor`, `currency`, `channel` |
| `order_status` | accepted, ready, served, completed, cancelled | `reference`, `name`, `status` |
| `reservation_confirmation` | reservation created or confirmed | `reference`, `name`, `status`, `reservationAt`, `partySize`, `tableLabel` |
| `payment_receipt` | verified online payment or captured manual payment | `reference`, `name`, `amountMinor`, `currency`, `method`, `receiptReference` |

Amounts are integer minor units. `formatMoney` converts them for display, so
callers must never pass major-unit decimals.

Templates render a subject plus plain text and a simple escaped HTML body.
Rendering is pure (`renderTemplate`) and unit tested.

To avoid notification spam, order status messages are only sent for
**accepted, ready, served, completed and cancelled**. `submitted` and
`preparing` are deliberately silent.

## Idempotency

Each enqueue carries a `singletonKey` of
`<event>:<entityId>[:<status>]:<channel>`:

- `order-confirmation:<orderId>:email`
- `order-status:<orderId>:ready:sms`
- `reservation-confirmed:<reservationId>:email`
- `payment-receipt:<attemptId|paymentId>:email`

pg-boss collapses the same key within its singleton window (60s), so duplicate
status updates, webhook retries and replayed events do not double-send. Each
channel has its own key, so an email-only contact still gets the email when SMS
has no destination.

## Emit points

| Event | Where | Template |
| --- | --- | --- |
| Guest order placed | `storefront.service.placeOrder` after commit | `order_confirmation` |
| Order status change | `orders.service.publishOrderStatusChanged` | `order_status` (guard above) |
| Reservation created | `reservations.service.createGuestReservation` | `reservation_confirmation` |
| Reservation confirmed | `reservations.service.confirmReservation` | `reservation_confirmation` |
| Online payment verified paid | `payments-online.service.finalizePaid` | `payment_receipt` |
| Manual payment captured | `payments.service.capturePayment` | `payment_receipt` |

Contact resolution: order messages use `Order.guestPhone` and the linked
`Customer.email` / `Customer.phone`; the storefront also passes the submitted
`guestEmail` because orders do not store it. Reservation messages use
`Reservation.guestEmail` / `guestPhone`.

## Adding an SMS gateway

The generic HTTP provider already fits any gateway that accepts
`POST {to, from, text}` with a bearer token — no code change:

```dotenv
SMS_PROVIDER=http
SMS_HTTP_URL=https://gateway.example.com/api/send
SMS_HTTP_API_KEY=your-key
SMS_HTTP_FROM=RESTO
```

If a gateway needs a different body or auth scheme, add one file under
`src/modules/messaging/providers/` implementing `SmsProvider` and select it in
`registry.ts` (`smsProvider`). Add its env vars to `src/config/env.ts` and
`.env.example`. Keep network calls injectable (`fetch`) so tests can mock them.

## Local testing

### Console provider (default)

1. Leave `SMTP_HOST` and `SMTP_*` empty, and `SMS_PROVIDER=console`.
2. Start the API and worker (`pnpm dev` / `pnpm worker`, or run `JOBS_MODE=inprocess`).
3. Place a storefront order with a guest email and/or phone, or create a
   reservation.
4. The worker logs lines such as:
   `outbound email (console provider) to="a***@e.com" subject="Order ORD-… received"`
   and `outbound sms (console provider) to="+8801***89"`. Full addresses and
   phone numbers are never logged.

### SMTP with Mailpit / MailHog

Any local catchers work; Mailpit is a common choice:

```bash
docker run --rm -p 1025:1025 -p 8025:8025 axllent/mailpit
```

```dotenv
SMTP_HOST=127.0.0.1
SMTP_PORT=1025
SMTP_SECURE=false
SMTP_FROM=orders@example.test
```

Place an order and open <http://localhost:8025> to read the message. No
username/password is needed for Mailpit.

### Verifying dedupe and retries

- Replay the same event twice: the second enqueue returns
  `{ queued: false, reason: "duplicate" }` for that channel key.
- Check `GET /api/health` reports `jobs`, and admin job views show failed /
  dead-lettered messaging jobs if a gateway is down.
- All provider network calls are mocked in the unit suite; no test sends real
  email or SMS.

## Adding a template

1. Add the name to `MESSAGING_TEMPLATES` in `contracts.ts`.
2. Add a renderer to `renderers` in `templates.ts` and a unit test.
3. Enqueue with `notifyGuest({ template, ... })` from the business service.
