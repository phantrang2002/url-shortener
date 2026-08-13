# Environment & Tooling

## Scripts (`package.json`)

| Script | Command | Purpose |
|--------|---------|---------|
| `start` | `node src/index.js` | Run API |
| `dev` | `node --watch src/index.js` | API with reload |
| `dev:web` | `npm run dev --prefix web` | Vite UI on `:5173` |
| `build:web` | `npm run build --prefix web` | Production UI build |
| `test` | `node --test test/**/*.test.js` | Unit tests |
| `db:migrate` | `node scripts/migrate.js` | Apply `schema.sql` |

## Local setup

```bash
cp .env.example .env
docker compose up -d
npm install
npm run db:migrate   # optional if compose init already applied schema
npm test
npm run dev          # API http://localhost:3000
npm run dev:web      # UI  http://localhost:5173 (needs API running)
```

## Environment variables

Defaults mirror `.env.example` / `src/config.js`:

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` / `HOST` | `3000` / `0.0.0.0` | Listen address |
| `BASE_URL` | `http://localhost:3000` | Public short URL prefix |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed origins (comma-separated) |
| `WORKER_ID` | `1` | Snowflake worker (unique per instance) |
| `MYSQL_*` | local docker creds | DB connection + `MYSQL_POOL_SIZE` |
| `REDIS_HOST` / `REDIS_PORT` / `REDIS_URL` | localhost:6379 | Redis; `REDIS_URL` overrides host/port |
| `CACHE_TTL_SECONDS` | `86400` | Redis positive TTL base |
| `CACHE_NEGATIVE_TTL_SECONDS` | `45` | Negative cache TTL |
| `L1_TTL_MS` / `L1_MAX_ENTRIES` | `15000` / `10000` | In-process LRU |
| `CACHE_SOFT_REFRESH_SECONDS` | `300` | Early-refresh window (not in `.env.example` but supported) |
| `CLICK_FLUSH_INTERVAL_MS` | `2000` | Click flusher period |
| `LOG_LEVEL` | `info` | `debug` / `info` / `warn` / `error` (not in `.env.example`) |
| `LOG_FORMAT` | pretty unless set | `json` forces JSON lines; also JSON when `NODE_ENV=production` |

Frontend (Vite): `VITE_API_BASE` optional; empty means same-origin `/api` via the Vite proxy.

Do not commit `.env` (listed in `.gitignore`).

## Dependencies (runtime)

Fastify, `@fastify/cors`, mysql2, ioredis, lru-cache, zod, dotenv, `@fastify/swagger`, `@fastify/swagger-ui`.

Frontend (`web/`): React 19, Vite 6.
