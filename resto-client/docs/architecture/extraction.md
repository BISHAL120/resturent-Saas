# Extracting a module into a microservice

The codebase is a modular monolith: modules are already separated by table
ownership, a facade, and an event outbox, so extraction is mechanical.

## Preconditions

- The module has no cross-module Prisma joins.
- All callers use the module's `index.ts` facade.
- Its tables are listed in [modules.md](modules.md) and no other module writes them.
- Its events are written transactionally to `DomainEvent`.

## Steps

1. Create the service repository and copy `modules/<name>` into it.
2. Move the owned tables to the service's schema/database; keep ids stable.
3. Replace the facade body with an HTTP client that implements the same TypeScript
   interface (timeout, retry, idempotency key).
4. Move `app/api/v1/*/<name>` handlers or make the gateway call the new service.
5. Move integration tests; add contract tests for the HTTP client.
6. Add an outbox consumer for the events other modules already emit.
7. Delete the local module only after the contract tests pass against both targets.

## Recommended order

reporting → service → kitchen → floor → inventory → catalog → payments → orders → identity.

## Anti-patterns to avoid

- Shared tables between two services.
- Synchronous chains longer than two hops.
- Using the database as the integration bus without an outbox.
- Extracting orders first: it touches floor, payments, kitchen, inventory and crm.
