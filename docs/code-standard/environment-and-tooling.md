# Environment & Tooling

## Scripts (`package.json`)

| Script | Command | Purpose |
|--------|---------|---------|
| `start` | `node src/index.js` | Run server |
| `dev` | `node --watch src/index.js` | Dev with reload |
| `test` | `node --test test/**/*.test.js` | Unit tests |
| `db:migrate` | `node scripts/migrate.js` | Apply `schema.sql` |

## Local setup

```bash
cp .env.example .env
docker compose up -d
npm install
npm run db:migrate   # optional if compose init already applied schema
npm test
npm run dev
```

## Environment variables

Defaults mirror `.env.example` / `src/config.js`:

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` / `HOST` | `3000` / `0.0.0.0` | Listen address |
| `BASE_URL` | `http://localhost:3000` | Public short URL prefix |
| `WORKER_ID` | `1` | Snowflake worker (unique per instance) |
| `MYSQL_*` | local docker creds | DB connection + `MYSQL_POOL_SIZE` |
| `REDIS_HOST` / `REDIS_PORT` / `REDIS_URL` | localhost:6379 | Redis; `REDIS_URL` overrides host/port |
| `CACHE_TTL_SECONDS` | `86400` | Redis positive TTL base |
| `CACHE_NEGATIVE_TTL_SECONDS` | `45` | Negative cache TTL |
| `L1_TTL_MS` / `L1_MAX_ENTRIES` | `15000` / `10000` | In-process LRU |
| `CACHE_SOFT_REFRESH_SECONDS` | `300` | Early-refresh window (not in `.env.example` but supported) |
| `CLICK_FLUSH_INTERVAL_MS` | `2000` | Click flusher period |

Do not commit `.env` (listed in `.gitignore`).

## Dependencies (runtime)

Fastify, mysql2, ioredis, lru-cache, zod, dotenv, `@fastify/swagger`, `@fastify/swagger-ui`.
