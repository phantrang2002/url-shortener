# Directory Structure

```
url-shortener/
├── src/
│   ├── index.js           # Process entry: wiring, listen, graceful shutdown
│   ├── app.js             # Fastify app factory (CORS, routes, health, error handler)
│   ├── config.js          # Env → typed config object
│   ├── logger.js          # Pretty / JSON logs + Fastify logger options
│   ├── id/                # Snowflake + Base62
│   ├── cache/             # L1, Redis client, cache strategy, singleflight
│   ├── db/                # MySQL pool
│   ├── services/          # URL business logic
│   ├── routes/            # HTTP handlers (API + redirect)
│   ├── plugins/           # Swagger / OpenAPI registration
│   ├── workers/           # Click flusher interval
│   └── sql/schema.sql     # DDL
├── scripts/migrate.js     # Apply schema via mysql2
├── test/                  # node:test (id, cache, extractCode)
├── web/                   # Vite + React UI (create / inspect / local history)
│   ├── src/               # App, api, i18n, theme, storage, components
│   └── vite.config.js     # :5173; proxies /api and /health to :3000
├── docker-compose.yml
├── .env.example
├── package.json
└── docs/                  # Project documentation (this tree)
```

API code lives under `src/`. The UI is a separate package under `web/`. Tests cover pure modules (`id`, `cache`) plus `web/src/extractCode.js`.
