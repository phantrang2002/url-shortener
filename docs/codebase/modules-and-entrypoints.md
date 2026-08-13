# Modules & Entry Points

## Entry points

| Path | Role |
|------|------|
| `src/index.js` | Production/dev process entry (`npm start` / `npm run dev`) |
| `src/app.js` | `buildApp()` — Fastify instance used by the server |
| `scripts/migrate.js` | One-shot schema apply (`npm run db:migrate`) |

## Module responsibilities

| Module | Responsibility |
|--------|----------------|
| `src/config.js` | Load dotenv; export `config` (port, MySQL, Redis, cache TTLs, flusher interval) |
| `src/id/snowflake.js` | `SnowflakeGenerator`, `parseSnowflake` |
| `src/id/base62.js` | `encode` / `decode` |
| `src/db/pool.js` | Shared `mysql2` promise pool (`namedPlaceholders`) |
| `src/cache/redis.js` | ioredis client, availability flag, `RedisKeys` |
| `src/cache/l1.js` | Shared LRU instance |
| `src/cache/strategy.js` | cache get/set/invalidate/negative, TTL jitter, early refresh, click buffer |
| `src/cache/singleflight.js` | `Singleflight` + `urlLookupFlight` |
| `src/services/urlService.js` | `createUrl`, `resolveUrl`, `deactivateUrl`, `getUrlWithStats`, URL safety |
| `src/routes/urls.js` | `/api/urls` CRUD-ish endpoints |
| `src/routes/redirect.js` | `GET /:code` → 302 |
| `src/plugins/swagger.js` | Shared JSON schemas + Swagger UI at `/docs` |
| `src/workers/clickFlusher.js` | Periodic Redis → MySQL click flush |

## Tests

| File | Covers |
|------|--------|
| `test/base62.test.js` | Encode/decode round-trips |
| `test/snowflake.test.js` | Uniqueness, parsing, Base62 chain |
| `test/cache.test.js` | TTL jitter, early refresh, singleflight coalescing |

Run with `npm test` (`node --test test/**/*.test.js`).
