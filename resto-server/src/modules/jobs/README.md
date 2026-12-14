# Background jobs (pg-boss)

Background work runs on [pg-boss](https://pgboss.io/) using the existing
PostgreSQL database. There is no Redis or separate queue service. The module
owns the pg-boss instance, the job registry, tenant-scoped enqueueing, retries,
the dead-letter queue and the worker runtime.

## Modes

| `JOBS_MODE` | API process | Worker |
| --- | --- | --- |
| `off` | `enqueueJob` returns `{ queued: false, reason: "disabled" }` | does nothing |
| `inprocess` (default) | starts workers after `listen()` | `src/worker.ts` also works |
| `external` | only produces jobs (starts pg-boss lazily on first enqueue) | run `pnpm worker` / `node dist/worker.js` |

`enqueueJob` never throws into a request path. Invalid payloads, duplicate
singleton keys and queue errors are logged and returned as `{ queued: false }`.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `JOBS_MODE` | `inprocess` | `off`, `inprocess` or `external`. |
| `JOBS_CONCURRENCY` | `5` | Worker `localConcurrency` per queue. |
| `JOBS_RETRY_LIMIT` | `5` | Retries per job before it fails terminally. |
| `JOBS_SCHEMA` | `pgboss` | Schema pg-boss owns. Must be a lowercase identifier. |

pg-boss connects with `DATABASE_URL` and creates `JOBS_SCHEMA` on
`boss.start()`. The API and worker must use the same schema.

## Adding a job

1. Add the name and a Zod payload schema to `registry.ts`. Every payload must
   include `organizationId`; use `tenantJobPayload({...})` to enforce it.
2. Add the handler to `handlers.ts` (or call `registerJobHandler`). pg-boss v12
   handlers receive an array of jobs (one item by default).
3. Enqueue with `enqueueJob(name, payload, { singletonKey, ... })`.

Queues are created from the registry on `startBoss()`. Options set on an
existing queue are not changed by later starts; use a migration or
`boss.updateQueue()` if defaults change.

```ts
await enqueueJob(JOB_NAMES.systemPing, {
  organizationId,
  message: "hello",
})
```

## Idempotency

Pass `singletonKey` to collapse duplicate work. pg-boss only deduplicates a
`singletonKey` on a standard queue within a time window, so `enqueueJob` also
sets `singletonSeconds` (default 60). Both sends inside the window return the
same job; the second result is `{ queued: false, reason: "duplicate" }`.

## Retries and dead letters

Defaults are `retryLimit=JOBS_RETRY_LIMIT`, `retryDelay=1s`,
`retryBackoff=true` with a 300s cap. When retries are exhausted, pg-boss copies
the job to the `jobs.dead` queue and records `source_name`, `source_id`,
`source_retry_count` and the failure output on the copy.

`listFailedJobs(limit)` returns failed and dead-lettered jobs newest first with
ids, state, timestamps, source queue and a truncated error message. Payloads are
never returned, so secrets in job data do not leak into admin views.

## Deploy notes

- `boss.start()` creates the schema and runs pg-boss migrations automatically.
  The database role needs `CREATE` on the database (first deploy) and DDL on the
  schema (upgrades).
- In `external` mode run the worker as its own process. SIGTERM/SIGINT trigger a
  graceful `boss.stop()`, which drains in-flight handlers.
- Multiple API and worker instances are safe: pg-boss uses
  `SELECT ... FOR UPDATE SKIP LOCKED` and an instance registry in Postgres.
- `GET /api/health` reports `jobs: { mode, started }` additively.

## Files

- `registry.ts` — job names, payload schemas, queue defaults, dead-letter name.
- `queue.ts` — pg-boss singleton, queue creation, `enqueueJob`, `listFailedJobs`.
- `handlers.ts` — handler registry, `startJobWorkers` / `stopJobWorkers`.
- `src/worker.ts` — standalone worker entrypoint with graceful shutdown.
