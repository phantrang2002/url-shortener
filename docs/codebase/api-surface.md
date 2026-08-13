# API Surface

Interactive OpenAPI: `http://localhost:3000/docs`  
OpenAPI JSON: `http://localhost:3000/docs/json`

## Endpoints

| Method | Path | Success | Notes |
|--------|------|---------|--------|
| `GET` | `/health` | `200` `{ ok: true }` | Liveness |
| `POST` | `/api/urls` | `201` create response | Body: `{ url, expiresAt? }` |
| `GET` | `/api/urls/:code` | `200` metadata + clicks | MySQL read |
| `DELETE` | `/api/urls/:code` | `200` `{ code, isActive: false }` | Soft-delete |
| `GET` | `/:code` | `302` Location = long URL | `404` / `410` on miss/gone |

## Error shape

Most failures: `{ "error": "<message>" }` with `statusCode` from service (`400`/`404`/`410`/`500`). Global Fastify error handler in `app.js` uses the same shape.

## Path reservations

Redirect handler treats these as non-codes (404): `api`, `health`, `docs`, `documentation`, `swagger`.
