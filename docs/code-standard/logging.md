# Logging

App logs go through `src/logger.js`. Fastify uses the same module via `createFastifyLoggerOptions()`.

## Formats

| Condition | Output |
|-----------|--------|
| `LOG_FORMAT=json` **or** `NODE_ENV=production` | One JSON object per line (pino-compatible `level` numbers) |
| Otherwise (default local) | Colored pretty lines on stdout when TTY; `NO_COLOR=1` disables color |

`LOG_LEVEL` defaults to `info` (`debug` / `info` / `warn` / `error`).

## Tags

Every app log has a `tag` so cache vs HTTP vs DB is greppable:

| Tag | Used for |
|-----|----------|
| `http` | Request/response lines and 5xx errors |
| `l1` | In-process LRU hit/miss/set/delete |
| `redis` | Connect, GET/SET/DEL, click `INCR`, degrade skip |
| `cache` | Redis operation failures (warn, request continues) |
| `mysql` | Pool ready; `SELECT` on cache miss |
| `flusher` | Click-flusher start / flush errors |
| `app` | Listen address, public URL, shutdown |

Helper: `log.info(tag, msg, extra)` (also `debug` / `warn` / `error`).

## HTTP request logging

In pretty mode, Fastify’s default request logger is disabled. An `onResponse` hook logs `METHOD url → status  ms` at info / warn (≥400) / error (≥500). `/favicon.ico` is skipped.

In JSON/production mode, Fastify’s built-in request logging stays on (still skipping `/favicon.ico`).

The global error handler logs 5xx with `{ tag: 'http', err }` then still returns `{ error: "<message>" }`. Logging failures must not hide the original error.

## Cache path

Redirect lookups log L1 then Redis HIT/MISS (including negative keys), write-through SET, and invalidate DEL. Redis down is a warn + skip, not a crash.
