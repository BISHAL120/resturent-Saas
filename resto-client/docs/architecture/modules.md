# Modules and ownership

## Ownership table

| Module | Tables it owns | Extraction order |
|---|---|---|
| `identity` | User, Session, Account, Verification, Organization, Member, Invitation, Subscription | last (everyone depends on it) |
| `catalog` | Branch, MenuCategory, MenuItem, Offer, OfferRedemption | 5 |
| `floor` | Table, TableSession | 2 |
| `orders` | Order, OrderItem, IdempotencyKey | 7 (most coupled) |
| `payments` | Payment | 6 |
| `kitchen` | derived from OrderItem station/status/timestamps | 3 |
| `service` | ServiceRequest | 2 |
| `inventory` | Ingredient, StockMovement, RecipeLine | 4 |
| `workforce` | Employee | 4 |
| `crm` | Customer, LoyaltyEntry | 4 |
| `reporting` | read-only aggregate queries | 1 |
| `storefront` | none — BFF over catalog/orders/payments/crm/service | stays as gateway |

## Rules

1. A module reads and writes only its own tables. Cross-module data goes through
   the other module's `index.ts` facade.
2. No cross-module SQL joins. Reporting may query other tables through a dedicated
   read repository — the only documented exception.
3. Every tenant-owned query takes `organizationId` as an explicit argument and uses
   it in the `where` clause. Repositories never accept an unscoped id lookup.
4. Events are written with the business mutation in one transaction (`DomainEvent`),
   so a future extracted service can consume them without a dual-write.
5. Contracts import zod only. Services never import `next/*`.
6. Components never import repositories or Prisma.

## Adding a module

```text
modules/<name>/
  <name>.contracts.ts
  <name>.rules.ts
  <name>.service.ts
  <name>.repository.ts
  index.ts
app/api/v1/<role>/<resource>/route.ts   # thin: defineRoute(contract, service call)
docs/features/<name>.md
docs/api/<role>.md                       # generated from contracts
tests/unit/<name>.rules.test.ts
tests/integration/<name>.service.test.ts
tests/http/<role>/<resource>.test.ts
```
