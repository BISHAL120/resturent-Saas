# `/api/health` — API Reference

Base path: `/api/health`
Folder: `app/api/health/`

## Endpoints in this folder: 1

> Conventions, error envelope, identity headers, money, pagination → see [`app/api/README.md`](../../README.md).

### `GET /api/health` — Liveness probe

- **Purpose:** Returns service liveness and confirms DB connectivity. Used by uptime monitoring and load balancers. Performs `SELECT 1` against Postgres.
- **Source file:** `app/api/health/route.ts`
- **Identity headers:** none required
- **Query parameters:** _none_
- **Body (request):** _none_
- **Response — 200:**
  ```json
  {
    "success": true,
    "data": {
      "status": "ok",
      "db": "up",
      "timestamp": "ISO8601"
    }
  }
  ```
- **Errors:**
  - `503 DB_DOWN` — DB query threw (returned via `fail(...)`, not thrown)
