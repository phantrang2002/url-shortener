# Conventions

## Language & modules

- **ESM only** (`"type": "module"`); use `.js` extensions in relative imports.
- Node **≥20**; prefer built-ins (`node:test`, `node:assert/strict`) for tests.
- No TypeScript in-repo; JSDoc is used sparingly for public helpers.

## Naming

- Files: camelCase for modules (`urlService.js`, `clickFlusher.js`); folders by domain (`cache/`, `id/`).
- Redis key helpers live in `RedisKeys` (`url:`, `url:miss:`, `clicks:`).
- HTTP errors attach `err.statusCode` and are mapped in routes / global handler (`{ error }` JSON).
- Logs use `log.<level>(tag, msg, extra)` with tags `http` / `l1` / `redis` / `cache` / `mysql` / `flusher` / `app` (see [logging.md](logging.md)).

## Validation & safety

- Request bodies: **Zod** in the service layer (`createSchema`).
- Route OpenAPI schemas: Fastify JSON Schema (`$ref` shared schemas in `plugins/swagger.js`).
- URLs: protocol allowlist + host blocklist in `assertSafeUrl` (do not weaken without review).
- Short codes: regex `^[0-9A-Za-z]+$`, max length 16.
- CORS origins from `CORS_ORIGIN`. Empty JSON bodies must parse as no body (browser GET/DELETE often send `content-type: application/json` with no payload).

## Data access

- MySQL via shared pool with **named placeholders** (`:code`, `:id`).
- Snowflake IDs stored/sent as **decimal strings** when crossing JSON/MySQL boundaries.
- Prefer fire-and-forget (`void …`) for non-critical side effects on the redirect path (click buffer, early refresh).

## Caching rules of thumb

- Creates: always write-through after successful INSERT.
- Deletes / inactive / expired: invalidate; do not leave stale positive entries.
- Redis failures: log warn (`tag: cache` or `redis`) and continue with DB+L1; do not crash the request path.
