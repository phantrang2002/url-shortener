# Caching & Consistency

Read path is optimized for roughly **100 redirects : 1 create**. Target: high Redis (L2) hit rate; L1 absorbs hot keys.

## Cache layers

| Layer | Store | Role |
|-------|--------|------|
| L1 | In-process `lru-cache` | Hottest codes; short TTL (`L1_TTL_MS`, default 15s); max entries `L1_MAX_ENTRIES` |
| L2 | Redis 7 | Shared cache; keys `url:{code}`, negative `url:miss:{code}` |
| Source of truth | MySQL 8 | `urls` table; always authoritative for writes |

## Strategies

| Concern | Approach |
|---------|----------|
| Create → immediate redirect | **Write-through**: INSERT MySQL → `cacheSet` (L1 + Redis) |
| Soft-delete / expiry | DB update or treat as gone → **invalidate** L1 + Redis |
| Cache miss storm | **Singleflight** (`urlLookupFlight`) coalesces concurrent DB loads per code |
| Unknown codes | **Negative cache** (`url:miss:{code}`) with jittered short TTL |
| Hot key / thundering herd | L1 + **TTL jitter** (±10%) + **XFetch-style** probabilistic early refresh |
| Redis down | Degrade to MySQL + L1; creates still require MySQL |
| Click counts | Redis buffer (`clicks:{code}`, set `clicks:pending`); worker flushes to MySQL periodically (**eventual**) |

## Early refresh

When serving from Redis, remaining TTL vs `CACHE_SOFT_REFRESH_SECONDS` (default 300) may trigger a non-blocking `fetchAndCache` while still returning the cached value.

## Click buffer

Redirects call `bufferClick` (fire-and-forget). `clickFlusher` runs every `CLICK_FLUSH_INTERVAL_MS` (default 2000ms), applies deltas with `UPDATE ... click_count = click_count + :delta`, and cleans Redis keys.
