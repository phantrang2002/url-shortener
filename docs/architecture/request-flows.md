# Request Flows

## Create — `POST /api/urls`

1. Validate body with Zod (`url` required URL ≤2048; optional `expiresAt` ISO datetime in the future).
2. `assertSafeUrl`: only `http`/`https`; block localhost, link-local, metadata host, etc.
3. Snowflake `nextId()` → Base62 `code`.
4. `INSERT` into MySQL `urls`.
5. Write-through `cacheSet(code, payload)` (L1 + Redis).
6. Return `201` with `id`, `code`, `shortUrl`, `longUrl`, `expiresAt`.

## Redirect — `GET /:code`

1. Reject reserved path segments (`api`, `health`, `docs`, …) with 404.
2. Validate code shape (`^[0-9A-Za-z]+$`, length ≤16).
3. Resolve: L1 → Redis (incl. negative miss) → MySQL under singleflight.
4. Inactive or expired → `410 Gone` (and cache invalidate).
5. Missing → `404`.
6. Hit → `302` to `longUrl`; buffer click in Redis (async).

## Metadata — `GET /api/urls/:code`

Loads row from MySQL (not cache-first); returns payload plus `clickCount`, `createdAt`, `shortUrl`. Missing → `404`.

## Soft-delete — `DELETE /api/urls/:code`

1. `UPDATE urls SET is_active = 0 WHERE code = ? AND is_active = 1`.
2. `cacheInvalidate(code)`.
3. Zero affected rows → `404`; else `{ code, isActive: false }`.

## Health — `GET /health`

Returns `{ ok: true }` (liveness only; does not probe MySQL/Redis).
