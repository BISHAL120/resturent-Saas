# Deploying RestoOS

Production deployment guide for the Next.js client, Express API, pg-boss worker
and PostgreSQL. It is host-neutral: any Linux host with Docker Engine 24+ and
Compose v2 works. The reference stack in [`docker-compose.prod.yml`](./docker-compose.prod.yml)
is the supported topology.

- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Domains and TLS for tenants](#domains-and-tls-for-tenants)
- [First deployment](#first-deployment)
- [Environment checklist](#environment-checklist)
- [Migrations on deploy](#migrations-on-deploy)
- [Reverse proxy](#reverse-proxy)
- [Logs and monitoring](#logs-and-monitoring)
- [Backups and restore](#backups-and-restore)
- [Scaling caveats](#scaling-caveats)
- [Rollback](#rollback)
- [Go-live checklist](#go-live-checklist)

## Architecture

```
                    Internet
                       │  443/TLS
             ┌─────────▼──────────┐
             │  Reverse proxy     │  TLS, HTTP/2, WebSocket upgrade
             │  (Caddy / nginx)   │  preserves Host + X-Forwarded-*
             └───┬────────────┬───┘
        HTTP     │            │   WebSocket upgrade
   ┌─────────────▼──┐     ┌───▼───────────────┐
   │ client :3000   │────▶│ server :4000      │
   │ Next standalone│ /api│ Express + ws      │
   └────────────────┘     └───┬───────────┬───┘
                              │           │
                       ┌──────▼─────┐ ┌───▼─────────┐
                       │ postgres   │ │ worker      │
                       │ :5432      │ │ pg-boss     │
                       └────────────┘ └─────────────┘
                              ▲
                       ┌──────┴─────┐
                       │ migrate    │  one-shot, then exits
                       └────────────┘
```

| Service | Image | Published | Responsibility |
| --- | --- | --- | --- |
| `client` | Next.js standalone (`node server.js`) | `CLIENT_PORT` (default 3000) | Apex site, tenant storefront/staff panels, same-origin `/api/*` proxy, CSP |
| `server` | Express (`node dist/server.js`) | `SERVER_PORT` (default 4000) | REST API, Better Auth, realtime WebSocket, payment webhooks, enqueues jobs |
| `worker` | same image as `server`, `node dist/worker.js` | none | Consumes pg-boss queues (email, SMS, notifications) |
| `postgres` | `postgres:16-alpine` | none | Prisma data + pg-boss schema |
| `migrate` | same image as `server` | none | `prisma migrate deploy`, exits 0 before API/worker start |

Key properties:

- Only `client` and `server` publish host ports. Postgres and the worker stay on
  the internal `backend`/`edge` networks.
- The browser talks to **one origin**: HTML/assets and most `/api/*` go to the
  client; the client's route handler forwards them to
  `EXPRESS_API_URL=http://server:4000`. Webhooks, provider returns and the
  realtime socket are the exceptions (next two bullets).
- The realtime socket connects **directly to the API** on
  `/api/v1/realtime/ws`; the proxy must forward the upgrade for that path to
  `server:4000`, not to the client.
- Payment webhooks and provider returns (`/api/v1/payments/webhooks/*`,
  `/api/v1/payments/return/*`) are also routed **directly to the API** so the
  provider signature headers (e.g. `Paddle-Signature`) and the raw request body
  reach Express untouched.
- Tenant identity is derived from the Host header. In the default setup
  `TRUST_PROXY=true` and the client forwards `x-forwarded-host`, so the API
  resolves `<slug>.example.com` without a shared tenant header. Set
  `TRUST_TENANT_HEADER=true` + `TENANT_HEADER_SECRET` only if your proxy
  rewrites Host and you want the client to authenticate the tenant header.
- Both the API and worker run the same image with `JOBS_MODE=external`, so the
  API only enqueues and the worker only processes.
- `/api/health` is readiness (checks the database, returns `503` when down).
  `/api/health/live` is liveness and never touches the database.

## Prerequisites

- Linux host (x86_64 or arm64), 2 vCPU / 4 GB RAM minimum; 4 vCPU / 8 GB for
  production traffic.
- Docker Engine 24+ with the Compose v2 plugin (`docker compose version`).
- A release checkout of this repository (`git clone`, `git checkout <tag>`).
- A DNS provider that can issue a **wildcard** certificate via DNS-01, or a
  managed load balancer that terminates TLS for `example.com` and
  `*.example.com`.
- A PostgreSQL backup target (object storage or another host).

Do not install a second PostgreSQL server on the host; the stack runs its own
with a named volume (`pgdata`).

## Domains and TLS for tenants

Tenants are served from `{slug}.example.com`; the apex `example.com` serves the
marketing site, sign-in and workspace creation. Required DNS records:

| Name | Type | Value |
| --- | --- | --- |
| `example.com` | A / AAAA | host IPv4 / IPv6 |
| `*.example.com` | A / AAAA | same address |
| `www.example.com` (optional) | CNAME | `example.com` |

A wildcard certificate **requires DNS-01**; HTTP-01 cannot validate
`*.example.com`. Options:

1. Caddy with a DNS provider module (see [Caddy](#caddy)).
2. certbot with a DNS plugin:
   `certbot certonly --dns-cloudflare --dns-cloudflare-credentials ~/.secrets/cloudflare.ini -d example.com -d '*.example.com'`.
3. A load balancer / CDN that manages the wildcard certificate for you.

Set `ROOT_DOMAIN=example.com`, `NEXT_PUBLIC_ROOT_DOMAIN=example.com`,
`BETTER_AUTH_URL=https://example.com`, `CORS_ORIGINS=https://example.com` and
`TRUSTED_ORIGINS=https://example.com,https://*.example.com`. Keep the wildcard
only in `TRUSTED_ORIGINS`; `CORS_ORIGINS` must be exact origins.

## First deployment

```sh
# 1. Get the release
git clone <repo-url> /srv/restos && cd /srv/restos
git checkout <release-tag>

# 2. Create the environment file (never committed)
cp .env.production.example .env.production
chmod 600 .env.production
$EDITOR .env.production

# 3. Build and start postgres → migrate → server/worker → client
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build

# 4. Verify
docker compose --env-file .env.production -f docker-compose.prod.yml ps
docker compose --env-file .env.production -f docker-compose.prod.yml logs -f migrate server worker
curl -fsS http://127.0.0.1:4000/api/health | jq
```

Then put the [reverse proxy](#reverse-proxy) in front, point DNS at it, and
create the first real workspace at `https://example.com/create-workspace`.
Sign-up creates the organisation and its Admin account; there is no default
superuser.

**Never run `pnpm db:seed` (or `pnpm tsx scripts/seed.ts`) in production.** The
seed recreates the `demo` tenant with published demo passwords and would leave a
known-credential account on a live system. Databases created by
`prisma migrate deploy` start empty by design.

## Environment checklist

All variables live in one `.env.production`, used both for compose
interpolation (`--env-file`) and as the container `env_file`. The full annotated
list is [`.env.production.example`](./.env.production.example). Required values:

| Variable | Required | Where to get it / how to set it |
| --- | --- | --- |
| `POSTGRES_USER`, `POSTGRES_DB` | yes | Choose once. Do not change after the volume is initialised. |
| `POSTGRES_PASSWORD` | yes | `openssl rand -base64 32`; URL-encode it in `DATABASE_URL`. |
| `DATABASE_URL` | yes | `postgresql://<user>:<password>@postgres:5432/<db>`; host must be `postgres`. |
| `BETTER_AUTH_SECRET` | yes | `openssl rand -base64 48` (32+ chars). Rotating it invalidates sessions and, unless dedicated secrets are set, QR codes and realtime tickets. |
| `BETTER_AUTH_URL` | yes | `https://example.com` (apex, HTTPS, no trailing slash). |
| `ROOT_DOMAIN` | yes | `example.com` (no scheme/port). |
| `CORS_ORIGINS` | yes | Exact browser origins, comma-separated: `https://example.com`. No wildcards. |
| `TRUSTED_ORIGINS` | yes | `https://example.com,https://*.example.com`. This drives CSRF/redirect and websocket origin checks. |
| `COOKIE_SECURE` | yes | `true`. The server refuses to start in production when false. |
| `TRUST_PROXY` | yes behind a proxy | `true`. Trusts exactly one `X-Forwarded-*` hop. |
| `TRUST_TENANT_HEADER` / `TENANT_HEADER_SECRET` | only if enabled | Keep `false` for the default proxy. If `true`, generate a 24+ char secret (`openssl rand -base64 32`) and expose it to the client as `EXPRESS_PROXY_SECRET` (compose does this from `TENANT_HEADER_SECRET`). |
| `PAYMENTS_PUBLIC_BASE_URL` | for online payments | Public origin providers can reach, e.g. `https://example.com` (or `https://api.example.com` for a split host). Leave empty to disable hosted checkout. |
| `UDDOKTAPAY_BASE_URL` | BDT payments | Origin of your own UddoktaPay installation (or sandbox host giving you a test brand). |
| `UDDOKTAPAY_API_KEY` | BDT payments | UddoktaPay dashboard → brand → API key with `payment:checkout` and `payment:verify`. |
| `PADDLE_API_KEY` | non-BDT payments | Paddle dashboard → **Developer Tools → Authentication**. Use the live key with `PADDLE_ENVIRONMENT=live`. |
| `PADDLE_WEBHOOK_SECRET` | non-BDT payments | Paddle dashboard → **Notification destinations** → signing secret. Register `https://<api-domain>/api/v1/payments/webhooks/paddle` and subscribe to `transaction.completed`, `transaction.payment_failed`, `transaction.canceled`. |
| `SMTP_HOST` + `SMTP_FROM` | email notifications | Any SMTP provider (Postmark, Amazon SES, Mailgun, SendGrid, your host). Use provider SMTP credentials or an app password in `SMTP_PASS`; `SMTP_PORT=587` + `SMTP_SECURE=false` for STARTTLS, `465` + `true` for implicit TLS. |
| `SMS_HTTP_URL` + `SMS_HTTP_API_KEY` + `SMS_HTTP_FROM` | SMS notifications | Your SMS gateway. It must accept `POST {to,from,text}` and `Authorization: Bearer <key>`. Set `SMS_PROVIDER=http`. |
| `NEXT_PUBLIC_ROOT_DOMAIN` | yes (build time) | `example.com`. Rebuild the client image after changing any `NEXT_PUBLIC_*`. |
| `NEXT_PUBLIC_APP_URL` | yes (build time) | `https://example.com`. |

Optional but recommended:

| Variable | Default | Notes |
| --- | --- | --- |
| `QR_TOKEN_SECRET` | derived from `BETTER_AUTH_SECRET` | Set a dedicated `openssl rand -base64 32` value if you want QR rotation independent of auth. All API instances must share it. |
| `REALTIME_TICKET_SECRET` | derived from `BETTER_AUTH_SECRET` | Same rule; rotate together with `REALTIME_TICKET_TTL_SECONDS` in mind. |
| `TENANT_HEADER_SECRET` | empty | See above. |
| `NEXT_PUBLIC_REALTIME_WS_URL` | empty → `wss://<host>` | Set when the API host differs from the client host, e.g. `wss://api.example.com`. |
| `JOBS_SCHEMA` | `pgboss` | pg-boss owns this schema; never point it at `public`. |
| `LOG_LEVEL` | `info` | Use `debug` temporarily; `silent` in tests only. |

Generate every secret on the host and keep `.env.production` at mode `600`:

```sh
openssl rand -base64 48   # BETTER_AUTH_SECRET
openssl rand -base64 32   # POSTGRES_PASSWORD, QR_TOKEN_SECRET, REALTIME_TICKET_SECRET, TENANT_HEADER_SECRET
```

No secret belongs in `NEXT_PUBLIC_*`; those values are inlined into the browser
bundle.

## Migrations on deploy

The `migrate` service runs `prisma migrate deploy` once per deploy, after
Postgres is healthy and before the API and worker start:

```
postgres (healthy) → migrate (exits 0) → server + worker → client
```

- `up -d --build` recreates `migrate` when the image changes, so migrations run
  automatically on every release.
- To apply migrations without restarting the app:
  `docker compose --env-file .env.production -f docker-compose.prod.yml run --rm migrate`
- Migrations are forward-only. Never use `prisma migrate dev`, `migrate reset` or
  `db push` against production.
- Back up before a release that drops or rewrites columns; a code rollback does
  not undo a migration.
- pg-boss creates its own schema (`JOBS_SCHEMA`, default `pgboss`) and its tables
  on the first API/worker start after the queue is enabled. That schema is
  managed by pg-boss, not Prisma migrations — do not add it to
  `prisma/schema.prisma`.
- Jobs only run with `JOBS_MODE=external` here. If the worker is stopped, API
  requests still commit and enqueue; delivery resumes when the worker starts.

## Reverse proxy

The proxy must:

1. Terminate TLS for the apex and the wildcard tenant domain.
2. Preserve `Host` and set `X-Forwarded-Host`, `X-Forwarded-Proto` and
   `X-Forwarded-For` (the API trusts exactly one hop via `TRUST_PROXY=true`).
3. Route everything to `127.0.0.1:3000` **except** these API paths, which go
   to `127.0.0.1:4000`:
   - `/api/v1/realtime/ws` (with the WebSocket upgrade headers),
   - `/api/v1/payments/webhooks/*`,
   - `/api/v1/payments/return/*`.

   The webhook/return paths must bypass the Next route handler: it forwards a
   header allowlist that does not include provider signature headers such as
   `Paddle-Signature`. (Regular `/api/*` requests through the client are fine.)
4. Pass request bodies through byte-for-byte. Payment webhooks are verified
   against the raw body; never rewrite, re-serialize or buffer-transform them,
   and allow bodies up to at least 256 KB.
5. Keep idle/read timeouts above `REALTIME_HEARTBEAT_MS` (default 30 s), e.g.
   60+ seconds.

If the proxy runs in another container, replace `127.0.0.1` with the host
gateway or the published service address; `SERVER_PORT` and `CLIENT_PORT` are
the published host ports.

### Caddy

Caddy handles WebSocket upgrades and streaming bodies automatically. Wildcard
certificates need a DNS provider module:

```sh
xcaddy build --with github.com/caddy-dns/cloudflare
```

```caddyfile
{
  email ops@example.com
}

example.com, *.example.com {
  tls {
    dns cloudflare {env.CLOUDFLARE_API_TOKEN}
  }

  encode zstd gzip

  # Realtime socket + provider callbacks go straight to the API.
  # Caddy handles the WebSocket upgrade and streams bodies unchanged.
  @api path /api/v1/realtime/ws /api/v1/payments/webhooks/* /api/v1/payments/return/*
  handle @api {
    reverse_proxy 127.0.0.1:4000
  }

  # Everything else: Next.js (HTML, assets, /api/* proxy).
  handle {
    reverse_proxy 127.0.0.1:3000
  }
}
```

### nginx

```nginx
# /etc/nginx/conf.d/upgrade.conf
map $http_upgrade $connection_upgrade {
  default upgrade;
  ''      close;
}

server {
  listen 443 ssl;
  http2 on;
  server_name example.com *.example.com;

  ssl_certificate     /etc/letsencrypt/live/example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;

  # Payment webhooks are signed over the raw body: pass it through unchanged.
  client_max_body_size 2m;

  # Realtime WebSocket → API
  location = /api/v1/realtime/ws {
    proxy_pass http://127.0.0.1:4000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header Origin $http_origin;
    proxy_read_timeout 3600s;
    proxy_send_timeout 3600s;
    proxy_buffering off;
  }

  # Provider callbacks → API directly: raw body + signature headers intact
  location ~ ^/api/v1/payments/(webhooks|return)/ {
    proxy_pass http://127.0.0.1:4000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_request_buffering off;
    proxy_buffering off;
  }

  # Everything else → Next.js (which proxies /api/* to the API)
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }
}
```

Do not add `sub_filter`, request-body rewriting or WAF body inspection on
`/api/v1/payments/webhooks/*`; any byte change breaks `Paddle-Signature`
verification. UddoktaPay's webhook has no signature but expects the same fields.

### Split API host (alternative)

To keep the API on its own hostname, publish `SERVER_PORT` behind a second
site (`api.example.com`). Then:

- `PAYMENTS_PUBLIC_BASE_URL=https://api.example.com`
- webhook URLs: `https://api.example.com/api/v1/payments/webhooks/{paddle,uddoktapay}`
- `NEXT_PUBLIC_REALTIME_WS_URL=wss://api.example.com`
- route all of `api.example.com` (including the upgrade) to `server:4000`.

The client still forwards `x-forwarded-host` (the browser's tenant host), so
tenant resolution keeps working.

## Logs and monitoring

- API and worker log structured JSON through pino to stdout/stderr:
  `docker compose --env-file .env.production -f docker-compose.prod.yml logs -f server worker`.
- Docker's default `json-file` driver grows without bound. Configure rotation
  (daemon `/etc/docker/daemon.json`):

  ```json
  { "log-driver": "json-file", "log-opts": { "max-size": "20m", "max-file": "5" } }
  ```

  or add a `logging:` block per service.
- Health checks:
  - API container healthcheck probes `GET /api/health` (503 when the database is
    unreachable). `GET /api/health/live` is a pure process check for
    orchestrators/load balancers.
  - Client container healthcheck probes `GET /`.
  - `docker compose ps` shows `healthy`/`unhealthy`; inspect with
    `docker inspect --format '{{json .State.Health}}' <container>`.
- External uptime monitor: poll `https://example.com/` (client) and
  `https://example.com/api/health` through the proxy every minute; alert on
  non-200, `status: degraded`, or connection errors. The health payload includes
  `db`, `latencyMs`, `uptimeSeconds` and `jobs`.
- Alert on `unhealthy` containers, worker log errors, disk usage of the `pgdata`
  volume, and failed payment webhooks (pino `job enqueue failed` / queue
  `dead_letter`).
- Failed jobs are visible in the `pgboss.job` table (dead-letter queue
  `dead-letter`) and to admins through the notifications API when jobs are
  enabled.

## Backups and restore

The only stateful volume is `pgdata`. Include **all** schemas (`public` plus
the pg-boss schema) by dumping the whole database.

```sh
# Nightly custom-format dump (run from the repo directory)
mkdir -p /var/backups/restos
docker compose --env-file .env.production -f docker-compose.prod.yml \
  exec -T postgres pg_dump -U "${POSTGRES_USER:-resto}" -d "${POSTGRES_DB:-resto}" -Fc \
  > /var/backups/restos/resto-$(date +%F-%H%M).dump
```

- Keep 7–14 daily copies, plus weekly/monthly copies off the host (object
  storage with versioning/lifecycle is ideal).
- Encrypt off-host copies; the dump contains password hashes and customer data.
- Verify restores on a scratch host regularly — an untested backup is not a
  backup.

Restore:

```sh
cd /srv/restos
COMPOSE="docker compose --env-file .env.production -f docker-compose.prod.yml"

# Stop writers
$COMPOSE stop server worker

# Recreate an empty database (DROP destroys current data)
$COMPOSE exec -T postgres psql -U resto -d postgres \
  -c 'DROP DATABASE IF EXISTS resto WITH (FORCE);'
$COMPOSE exec -T postgres psql -U resto -d postgres \
  -c 'CREATE DATABASE resto OWNER resto;'

# Load the dump (add --clean --if-exists for a non-empty target)
$COMPOSE exec -T postgres pg_restore -U resto -d resto --no-owner \
  < /var/backups/restos/resto-YYYY-MM-DD-HHMM.dump

# Re-apply any migrations newer than the dump, then start
$COMPOSE run --rm migrate
$COMPOSE start server worker
$COMPOSE exec -T server node -e "fetch('http://127.0.0.1:4000/api/health').then(r=>r.text()).then(console.log)"
```

`docker compose down` keeps the volume; `down -v` deletes `pgdata` permanently.
Never use `-v` in production.

## Scaling caveats

- **API: run exactly one instance.** The realtime hub, connection limits, ticket
  replay cache and event fan-out are in-process. Two API containers would serve
  different sockets and tickets, and events published in one would not reach the
  other. Horizontal API scaling requires sticky routing plus a shared nonce
  store and a pub/sub fan-out layer — not implemented today.
- **Worker: safe to scale out.** pg-boss uses competing consumers, so
  `docker compose ... up -d --scale worker=3` is supported. Scale with worker
  replicas or `JOBS_CONCURRENCY` (each worker keeps a pool of
  `JOBS_CONCURRENCY`). Enqueues use singleton keys for deduplication; keep
  handlers idempotent.
- **Client: stateless** and can run behind a load balancer, but the realtime
  socket still connects to the single API instance, so do not expect the client
  replica to matter for socket capacity.
- **Postgres:** one primary on one host. For HA use a managed PostgreSQL and
  point `DATABASE_URL` at it; the compose volume remains a single point of
  failure on a single-host deployment. Prisma and pg-boss share the same
  database; watch connection counts as worker replicas grow.
- Single-host Compose has no zero-downtime rolling upgrade: `up -d` recreates
  containers with a brief gap. The `server` has a 20 s grace period to finish
  in-flight requests.

## Rollback

Images are tagged from `IMAGE_TAG` (set it per release, e.g.
`2026.12.13-1`). A rollback restores the previous image and restarts the stack.

```sh
# In .env.production
IMAGE_TAG=2026.12.12-1

docker compose --env-file .env.production -f docker-compose.prod.yml up -d
```

- `up -d` without `--build` uses the locally available image tag; keep the
  previous tag's image on the host (or push images to a registry and pull them).
- Migrations are forward-only. If the release included a destructive migration,
  restoring the old code alone can break queries — restore the matching database
  backup instead (see [Backups and restore](#backups-and-restore)).
- Rotating `BETTER_AUTH_SECRET` logs everyone out; rotating
  `QR_TOKEN_SECRET`/`REALTIME_TICKET_SECRET` invalidates printed QR codes and
  outstanding tickets respectively.

## Go-live checklist

- [ ] DNS: apex and `*.example.com` point at the proxy host.
- [ ] Wildcard TLS certificate issued (DNS-01) and auto-renewal tested.
- [ ] `.env.production` exists, mode `600`, no placeholder strings remain
      (`replace-with-…` fails the server boot check).
- [ ] `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, QR/realtime secrets generated
      with `openssl`; no secret is in `NEXT_PUBLIC_*` or git.
- [ ] `ROOT_DOMAIN`, `BETTER_AUTH_URL`, `CORS_ORIGINS`, `TRUSTED_ORIGINS`,
      `NEXT_PUBLIC_ROOT_DOMAIN`, `NEXT_PUBLIC_APP_URL` all use the real domain.
- [ ] `COOKIE_SECURE=true`, `TRUST_PROXY=true`, `NODE_ENV=production`.
- [ ] `IMAGE_TAG` set for this release and the image kept for rollback.
- [ ] `docker compose ps` shows postgres/server/client healthy, worker running,
      migrate exited 0; `curl` to `/api/health` returns `"db":"up"`.
- [ ] Proxy routes `/api/v1/realtime/ws` to the API with upgrade headers; a
      tenant page shows live updates without polling.
- [ ] Payment webhooks registered and a sandbox transaction verifies end to end;
      no proxy/WAF rewrites request bodies.
- [ ] SMTP sends a test order-confirmation email; SMS gateway sends a test
      message (or `SMS_PROVIDER=console` is an accepted launch decision).
- [ ] **No demo seed was run**; the first workspace was created through the UI
      with a real Admin account.
- [ ] Nightly `pg_dump` scheduled, copied off-host, and one restore rehearsed.
- [ ] Log rotation configured; uptime monitor + alerts on `/api/health`,
      unhealthy containers and disk usage.
- [ ] Smoke test: apex sign-in → create workspace → tenant subdomain loads →
      QR scan → guest order → staff accept/ready → payment → receipt.
- [ ] `docker compose config` in CI validates the compose file; the CI Docker
      job builds both images without pushing.
