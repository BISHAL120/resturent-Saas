# Testing

| Layer | Tool | What it proves |
|---|---|---|
| Unit | `node:test` + tsx | pure rules, validators, money, pagination, rate limits, CSP |
| Integration | `node:test` + local PostgreSQL | transactions, constraints, tenant scoping, concurrency |
| HTTP | `node:test` + route handlers | auth, roles, validation, status codes, idempotency |
| E2E | Playwright | real browser flows across the four panels and the storefront |
| Coverage | Node test runner | enforced thresholds over unit + integration + HTTP |

## Commands

```bash
pnpm test:unit          # unit tests (no database)
pnpm test:legacy        # existing domain tests
pnpm test               # both
pnpm db:test:up         # local PostgreSQL for integration tests (port 5433)
pnpm test:coverage:all  # unit + integration + HTTP with enforced coverage thresholds
pnpm verify             # typecheck + lint + tests + build
```

## Conventions

- Inject `now` into anything time-dependent; never read the clock in a rule.
- Factories build a tenant, users and fixtures per test; tests truncate their schema.
- Every endpoint test covers: success, 401, 403, cross-tenant 404, validation 400,
  and its domain-specific 409/429.
- A documented error code must have an assertion.
- Database-backed suites run serially (`--test-concurrency=1`) because they
  share one local PostgreSQL database and truncate between tests.
- The local cluster lives in `.tmp/pgdata` on port 5433; CI uses the Docker
  service defined in `docker-compose.test.yml`.