# URL Shortener

Node.js + MySQL + Redis URL shortener with **Snowflake → Base62** IDs, multi-layer caching for a read-heavy workload, and async click counting.

**Documentation:** [docs/SUMMARY.md](docs/SUMMARY.md)

## Dark mode UI: 
<img width="1854" height="1077" alt="image" src="https://github.com/user-attachments/assets/2a1455b9-02a3-4f39-8126-43810b739134" />

## Light mode UI:
<img width="1854" height="1077" alt="image" src="https://github.com/user-attachments/assets/732e94a5-148e-43b2-afec-a36041d2b799" />

---

## English

### Stack

- **Fastify** API
- **MySQL 8** source of truth
- **Redis 7** L2 cache + click buffer
- **In-process LRU (L1)** for hot keys
- **Structured logs** — pretty on TTY; JSON when `LOG_FORMAT=json` or `NODE_ENV=production`

### ID generation

1. Generate a 64-bit **Snowflake** ID (`41-bit ms timestamp | 10-bit workerId | 12-bit sequence`).
2. Encode to **Base62** (`0-9A-Za-z`) for the public short code (~11 chars).
3. Store both `id` (PK) and `code` (UNIQUE) in MySQL.

No central `AUTO_INCREMENT` hotspot; safe across multiple API instances when each has a distinct `WORKER_ID`.

### Main flows (cache strategy)

#### Create — `POST /api/urls` (write-through)

```text
1. Validate URL (Zod) + block unsafe URLs (localhost, metadata IP, …)
2. Snowflake → id, Base62 → code
3. INSERT into MySQL
4. Write Redis + L1 immediately  ← write-through
5. Return 201 { shortUrl, code, ... }
```

Write-through means the short link is cache-warm right after create — the first redirect should not miss.

#### Redirect — `GET /:code` (cache-aside)

```text
1. Validate code (0-9A-Za-z only)
2. Resolve URL:
      L1 hit?     → use immediately
      Redis hit?  → use (+ optional early refresh)
      Miss?       → MySQL under singleflight
3. Missing / expired / inactive → 404 or 410
4. Hit → HTTP 302 Location: long_url
5. INCR click in Redis (do not UPDATE MySQL immediately)
```

#### Metadata & delete

| Path | Behavior |
|------|----------|
| **GET** `/api/urls/:code` | Read **MySQL directly** (not cache-first); includes `clickCount`, `createdAt`, … |
| **DELETE** `/api/urls/:code` | Soft-delete (`is_active = 0`) → invalidate Redis + L1 |

### Cache ideas (advanced, still simple)

| Idea | What it does |
|------|----------------|
| **Singleflight** | Many concurrent misses for the same `code` share **one** MySQL fetch (anti-stampede). Code: `src/cache/singleflight.js` |
| **Negative cache** | Remember missing codes as `url:miss:{code}` in Redis for a few seconds → fewer 404 `SELECT`s |
| **Async click count** | Each redirect: `Redis INCR clicks:{code}`; worker (`src/workers/clickFlusher.js`) periodically flushes deltas into MySQL → **eventual consistency** (MySQL may lag by a few seconds) |
| **Redis down** | App still runs via MySQL + L1; create still needs MySQL. You only lose L2 speedup / click buffer |

```text
Redirect click path:

  Redis: INCR clicks:{code}          // fast
       ↓ (every few seconds)
  Worker: UPDATE urls.click_count += delta
```

### Consistency & caching summary

| Concern | Strategy |
|---------|----------|
| Create → immediate redirect | Write-through to Redis/L1 (read-your-writes) |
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

### Frontend (React)

Vite + React UI in `web/` — create, inspect, copy, and soft-delete. History is stored in `localStorage` (the API has no list endpoint).

```bash
npm install --prefix web
npm run dev          # API on :3000
npm run dev:web      # UI on http://localhost:5173
```

Vite proxies `/api` to the Fastify server. Short links still open on `BASE_URL` (`http://localhost:3000/<code>`) so redirects work.

### Project layout

```text
src/
  index.js          # Boot: Redis → MySQL → app → click flusher
  app.js            # Fastify factory + CORS + routes
  config.js         # .env
  logger.js         # Pretty / JSON logs
  id/               # Snowflake + Base62
  cache/            # L1, Redis, strategy, singleflight
  db/               # MySQL pool (mysql2)
  services/         # URL business logic
  routes/           # HTTP handlers
  workers/          # Periodic click flush
  sql/schema.sql    # DDL
web/                # Vite + React UI
docker-compose.yml  # Local MySQL + Redis
```

**Suggested reading order:** `schema.sql` → `routes/` → `services/urlService.js` → `id/` → `cache/strategy.js` (read-path heart).

---

## Tiếng Việt

Tài liệu đầy đủ: [docs/SUMMARY.md](docs/SUMMARY.md) 

### Mục tiêu

Dịch vụ rút gọn URL tối ưu **đọc nhiều / ghi ít** (~100 redirect : 1 create), dùng Snowflake + Base62 cho ID, Redis + L1 cho cache, MySQL làm nguồn đúng.

### Sinh ID

- **Snowflake** đảm bảo unique khi chạy nhiều instance (`WORKER_ID` khác nhau).
- **Base62** tạo mã ngắn, an toàn trên URL.
- Lưu `id` (BIGINT PK) và `code` (UNIQUE) trong bảng `urls`.

### Các luồng chính (cache strategy)

#### Tạo link — `POST /api/urls` (write-through)

```text
1. Validate URL (Zod) + chặn URL nguy hiểm (localhost, metadata IP, …)
2. Snowflake → id, Base62 → code
3. INSERT vào MySQL
4. Ghi luôn vào Redis + L1  ← write-through
5. Trả 201 { shortUrl, code, ... }
```

**Write-through:** vừa ghi DB vừa ghi cache → tạo xong mở short link **ngay** không bị miss cache.

#### Redirect — `GET /:code` (cache-aside)

```text
1. Kiểm tra code hợp lệ (chỉ 0-9A-Za-z)
2. Tìm URL:
      L1 hit?     → dùng luôn
      Redis hit?  → dùng + có thể refresh sớm
      Miss?       → hỏi MySQL (singleflight)
3. Không có / hết hạn / inactive → 404 hoặc 410
4. Có → HTTP 302 Location: long_url
5. Tăng click trong Redis (không UPDATE MySQL ngay)
```

#### Metadata & xóa

| Path | Hành vi |
|------|---------|
| **GET** `/api/urls/:code` | Đọc **trực tiếp MySQL** (không ưu tiên cache); có `clickCount`, `createdAt`, … |
| **DELETE** `/api/urls/:code` | Soft-delete (`is_active = 0`) → xóa key Redis + L1 |

### Ý tưởng cache “nâng cao” nhưng dễ hiểu

| Ý tưởng | Giải thích |
|---------|------------|
| **Singleflight** | Nhiều request cùng lúc miss cùng `code` → chỉ **một** lần `SELECT` MySQL; các request còn lại chờ chung kết quả (chống stampede). Code: `src/cache/singleflight.js` |
| **Negative cache** | Code không tồn tại → nhớ tạm `url:miss:{code}` trên Redis vài giây → đỡ spam `SELECT` với 404 |
| **Click bất đồng bộ** | Mỗi redirect: `Redis INCR clicks:{code}`; worker (`src/workers/clickFlusher.js`) định kỳ flush vào MySQL → **eventual consistency** (số click MySQL có thể trễ vài giây) |
| **Redis chết** | App **vẫn chạy** nhờ MySQL + L1; tạo link vẫn cần MySQL. Chỉ mất tăng tốc L2 / buffer click |

```text
Đường đếm click:

  Redis: INCR clicks:{code}          // nhanh
       ↓ (mỗi vài giây)
  Worker: UPDATE urls.click_count += delta
```

### Cache & consistency (tóm tắt)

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

Frontend React (`web/`):

```bash
npm install --prefix web
npm run dev:web      # http://localhost:5173  (API vẫn chạy ở :3000)
```

Swagger UI để test API: **http://localhost:3000/docs**

Tạo link: `POST /api/urls` với body `{ "url": "https://..." }`.  
Redirect: `GET /:code` → HTTP 302.

### Cấu trúc thư mục

```text
src/
  index.js          # Khởi động: Redis → MySQL → app → click flusher
  app.js            # Tạo Fastify, CORS, gắn routes
  config.js         # Đọc .env
  logger.js         # Log pretty / JSON
  id/               # Snowflake + Base62
  cache/            # L1, Redis, strategy, singleflight
  db/               # MySQL pool (mysql2)
  services/         # Business logic URL
  routes/           # HTTP handlers
  workers/          # Flush click định kỳ
  sql/schema.sql    # DDL
web/                # Giao diện Vite + React
docker-compose.yml  # MySQL + Redis local
```

**Gợi ý đọc theo thứ tự:** `schema.sql` → `routes/` → `services/urlService.js` → `id/` → `cache/strategy.js` (trái tim tối ưu đọc).
