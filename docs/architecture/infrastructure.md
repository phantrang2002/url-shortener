# Infrastructure

## Runtime stack

- **API**: Node.js ≥20, Fastify 5 (ESM), Zod validation, CORS, OpenAPI via `@fastify/swagger` + UI at `/docs`
- **DB**: MySQL 8.4 (`urls` table; see `src/sql/schema.sql`)
- **Cache**: Redis 7 (ioredis); optional degradation when unavailable
- **UI**: Vite + React 19 in `web/` (host process on `:5173`; proxies `/api` to the API)
- **Logs**: pretty TTY by default; JSON when `LOG_FORMAT=json` or `NODE_ENV=production` (`src/logger.js`)
- **Local deps**: `docker compose` starts MySQL + Redis; API and UI run on the host by default

## Docker Compose

`docker-compose.yml`:

- **mysql**: port `3306`, init schema mounted from `src/sql/schema.sql` into `/docker-entrypoint-initdb.d/`
- **redis**: port `6379`, Alpine image
- Named volume `mysql_data`

Schema can also be applied with `npm run db:migrate` (`scripts/migrate.js`).

## Schema (`urls`)

| Column | Type | Notes |
|--------|------|--------|
| `id` | `BIGINT UNSIGNED` PK | Snowflake ID |
| `code` | `VARCHAR(16)` UNIQUE | Base62 public code |
| `long_url` | `TEXT` | Target URL |
| `created_at` | `TIMESTAMP(3)` | Default now |
| `expires_at` | `TIMESTAMP(3)` NULL | Optional expiry |
| `is_active` | `TINYINT(1)` | Soft-delete flag |
| `click_count` | `BIGINT UNSIGNED` | Eventually updated from Redis buffer |

## Process lifecycle

`src/index.js`: connect Redis → warm MySQL pool → `buildApp()` → start click flusher → listen. On `SIGINT`/`SIGTERM`: stop flusher, close app, pool, Redis.

`buildApp()` enables `trustProxy`, registers CORS, then Swagger, `/health`, URL routes, and redirect. Pretty-mode HTTP access logs are an `onResponse` hook (see [logging.md](../code-standard/logging.md)).
