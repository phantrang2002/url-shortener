# ID Generation (Snowflake → Base62)

Short codes are derived from distributed unique IDs — not MySQL `AUTO_INCREMENT`.

## Snowflake (64-bit)

Layout implemented in `src/id/snowflake.js`:

| Bits | Field | Range / notes |
|------|--------|----------------|
| 41 | Timestamp (ms since custom epoch) | Epoch = `2024-01-01T00:00:00.000Z` |
| 10 | `workerId` | 0–1023; from `WORKER_ID` env |
| 12 | Sequence | Per-ms counter; wraps → wait next ms |

Behavior:

- Clock skew backward: brief busy-wait, then refuse if still behind.
- Same-ms overflow: wait until the next millisecond.
- Multi-instance safe when each process has a distinct `WORKER_ID`.

## Base62 encoding

`src/id/base62.js` encodes the Snowflake bigint with alphabet `0-9A-Za-z`.

- Public short code is URL-safe and typically ~11 characters for current IDs.
- Stored as `code` (`VARCHAR(16)`, `UNIQUE`) alongside `id` (`BIGINT UNSIGNED` PK).

## Why this design

- Avoids a central auto-increment hotspot under multi-writer create load.
- `id` remains a stable numeric PK; `code` is the public lookup key.
