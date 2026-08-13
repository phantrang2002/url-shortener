# Directory Structure

```
url-shortener/
├── src/
│   ├── index.js           # Process entry: wiring, listen, graceful shutdown
│   ├── app.js             # Fastify app factory (routes, health, error handler)
│   ├── config.js          # Env → typed config object
│   ├── id/                # Snowflake + Base62
│   ├── cache/             # L1, Redis client, cache strategy, singleflight
│   ├── db/                # MySQL pool
│   ├── services/          # URL business logic
│   ├── routes/            # HTTP handlers (API + redirect)
│   ├── plugins/           # Swagger / OpenAPI registration
│   ├── workers/           # Click flusher interval
│   └── sql/schema.sql     # DDL
├── scripts/migrate.js     # Apply schema via mysql2
├── test/                  # node:test unit tests
├── web/                   # Vite + React UI (create / inspect / local history)
├── docker-compose.yml
├── .env.example
├── package.json
└── docs/                  # Project documentation (this tree)
```

Application code lives under `src/`. Tests mirror core pure modules (`id`, `cache`) under `test/`.
