# Business Rules

Rules enforced in code (primarily `urlService.js` and redirect routes):

1. **Only http/https** long URLs are accepted.
2. **Blocked hosts**: `localhost`, `127.0.0.1`, `0.0.0.0`, `::1`, `metadata.google.internal`, `*.localhost`, and `169.254.*` (link-local / cloud metadata style).
3. **URL length** ≤ 2048 characters.
4. **Optional expiry** must be a future ISO datetime if provided.
5. **Short codes** are Base62 (`0-9A-Za-z`), max 16 characters; invalid shape → not found.
6. **Soft-delete only** — deactivate sets `is_active=0`; rows are not hard-deleted.
7. **Inactive or expired** links respond `410 Gone` on redirect (not `302`).
8. **Click counts** are eventually consistent; Redis buffer may lag MySQL by flush interval (and drops if Redis is unavailable).
9. **Reserved path names** are not treated as short codes (`api`, `health`, `docs`, …).
10. **Worker identity** — each creating instance should use a unique `WORKER_ID` (0–1023) to keep Snowflake IDs unique across processes.
