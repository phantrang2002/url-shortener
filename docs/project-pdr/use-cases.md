# Use Cases

## UC-1: Create short link

**Actor**: API client or React UI (`web/`)  
**Flow**: `POST /api/urls` with `{ "url": "https://..." }` and optional `expiresAt`.  
**Result**: `201` with `shortUrl` / `code`; link is immediately resolvable via redirect.

## UC-2: Follow short link

**Actor**: Browser or HTTP client  
**Flow**: `GET /{code}`  
**Result**: `302` to original long URL; click is counted asynchronously when Redis is up.

## UC-3: Inspect metadata

**Actor**: API client or React UI  
**Flow**: `GET /api/urls/{code}` (UI also accepts a pasted short URL and extracts the code).  
**Result**: Long URL, active/expiry flags, approximate `clickCount`, timestamps.

## UC-4: Disable link

**Actor**: API client or React UI  
**Flow**: `DELETE /api/urls/{code}`  
**Result**: Soft-delete (`is_active=0`); subsequent redirects return `410 Gone` after cache invalidation (L1 may hold stale data at most ~L1 TTL).

## UC-5: Expired link

**Actor**: End user following a link past `expires_at`  
**Result**: Treated as gone (`410`); caches invalidated on discovery.

## UC-6: Browser-local history

**Actor**: Person using the React UI  
**Flow**: Created/inspected links are stored in `localStorage` (max 40).  
**Result**: This browser can copy, refresh stats, or disable those codes. Other devices and the API have no list.
