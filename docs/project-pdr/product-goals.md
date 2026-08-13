# Product Goals

## Purpose

Provide a small, production-shaped **URL shortener** service: turn long `http(s)` URLs into short shareable links and redirect with low latency under a **read-heavy** workload.

## Design goals (evident from implementation)

1. **Fast redirects** — multi-layer cache (L1 + Redis) ahead of MySQL; avoid writing MySQL on every click.
2. **Scalable ID allocation** — Snowflake + Base62 so multiple API instances can create codes without a shared auto-increment bottleneck (distinct `WORKER_ID`).
3. **Read-your-writes on create** — write-through cache so a newly created short URL redirects immediately.
4. **Graceful degradation** — if Redis is down, continue serving from MySQL (+ L1); click buffering simply skips.
5. **Operability** — OpenAPI/Swagger UI at `/docs`; React UI in `web/` for create/inspect/delete; Docker Compose for MySQL/Redis locally.

## Non-goals (not present in codebase)

- User accounts / auth / ownership of links
- Custom vanity aliases
- Analytics dashboards beyond stored `click_count`
- Guaranteed exactly-once or strongly consistent click totals
