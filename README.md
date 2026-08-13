# URL Shortener

Node.js + MySQL + Redis URL shortener with **Snowflake → Base62** IDs, multi-layer caching for a read-heavy workload, and async click counting.

**Documentation:** [docs/SUMMARY.md](docs/SUMMARY.md)

---

## English

### Stack

- **Fastify** API
- **MySQL 8** source of truth
- **Redis 7** L2 cache + click buffer
- **In-process LRU (L1)** for hot keys

### ID generation

1. Generate a 64-bit **Snowflake** ID (`41-bit ms timestamp | 10-bit workerId | 12-bit sequence`).
2. Encode to **Base62** (`0-9A-Za-z`) for the public short code (~11 chars).
3. Store both `id` (PK) and `code` (UNIQUE) in MySQL.

No central `AUTO_INCREMENT` hotspot; safe across multiple API instances when each has a distinct `WORKER_ID`.

### Read / write paths

| Path | Flow |
|------|------|
| **Create** `POST /api/urls` | Snowflake → INSERT MySQL → write-through Redis + L1 → return `shortUrl` |
| **Redirect** `GET /:code` | L1 → Redis → MySQL (singleflight on miss) → `302` + Redis `INCR` click buffer |
| **Delete** `DELETE /api/urls/:code` | Soft-delete MySQL → invalidate Redis/L1 |

### Consistency & caching

| Concern | Strategy |
|---------|----------|
| Create → immediate redirect | Write-through to Redis (read-your-writes) |
| Disable link | DB update + cache invalidate (L1 stale ≤ L1 TTL) |
| Click counts | **Eventual** — Redis buffer flushed to MySQL every few seconds |
| Cache miss storm | Singleflight + negative cache (`url:miss:{code}`) |
| Hot key | L1 LRU + TTL jitter + probabilistic early refresh (XFetch-style) |
| Redis down | Degrade to MySQL + L1 |
| Target R/W | ~100:1 redirects:creates; aim L2 hit rate &gt; 95% |

### API / Swagger

Interactive docs (Try it out): **[http://localhost:3000/docs](http://localhost:3000/docs)**  
OpenAPI JSON: `http://localhost:3000/docs/json`

```bash
# Create
curl -s -X POST http://localhost:3000/api/urls \
  -H 'content-type: application/json' \
  -d '{"url":"https://example.com/very/long/path"}'

# Redirect
curl -sI http://localhost:3000/<code>

# Metadata
curl -s http://localhost:3000/api/urls/<code>

# Soft-delete
curl -s -X DELETE http://localhost:3000/api/urls/<code>
```

### Run locally

```bash
cp .env.example .env
docker compose up -d
npm install
npm run db:migrate   # optional if compose init already applied schema
npm test
npm run dev
```

### Project layout

```
src/
  id/           Snowflake + Base62
  cache/        L1, Redis client, cache-aside strategy, singleflight
  db/           MySQL pool
  services/     URL business logic
  routes/       API + redirect
  workers/      Click flusher
  sql/schema.sql
```

---

## Tiếng Việt

Tài liệu đầy đủ: [docs/SUMMARY.md](docs/SUMMARY.md)

### Mục tiêu

Dịch vụ rút gọn URL tối ưu **đọc nhiều / ghi ít** (~100 redirect : 1 create), dùng Snowflake + Base62 cho ID, Redis + L1 cho cache, MySQL làm nguồn đúng.

### Sinh ID

- **Snowflake** đảm bảo unique khi chạy nhiều instance (`WORKER_ID` khác nhau).
- **Base62** tạo mã ngắn, an toàn trên URL.
- Lưu `id` (BIGINT PK) và `code` (UNIQUE) trong bảng `urls`.

### Cache & consistency

- **Write-through** khi tạo link → redirect ngay không miss cache.
- **Cache-aside** khi đọc: L1 → Redis → MySQL.
- **Singleflight** chống stampede khi miss.
- **Negative cache** giảm đập DB với code 404.
- **Hotkey**: L1 + jitter TTL + early refresh xác suất.
- **Click count**: ghi Redis trước, worker flush bất đồng bộ vào MySQL (eventual consistency).
- Redis chết → vẫn đọc được từ MySQL (+ L1); tạo link vẫn cần MySQL.

### Chạy nhanh

```bash
cp .env.example .env
docker compose up -d
npm install && npm test && npm run dev
```

Swagger UI để test API: **http://localhost:3000/docs**

Tạo link: `POST /api/urls` với body `{ "url": "https://..." }`.  
Redirect: `GET /:code` → HTTP 302.
