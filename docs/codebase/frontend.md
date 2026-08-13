# Frontend (`web/`)

Vite + React 19 UI for create / inspect / copy / soft-delete. There is **no list API**; history lives in this browser’s `localStorage` only (`url-shortener.history`, max 40).

Dev server: `http://localhost:5173` (`npm run dev:web`). Vite proxies `/api` and `/health` to Fastify on `:3000`. Short links still open on `BASE_URL` (`http://localhost:3000/<code>`) so redirects work.

CORS: Fastify allows `CORS_ORIGIN` (default `http://localhost:5173`).

## Layout

| Path | Role |
|------|------|
| `web/src/main.jsx` | React mount |
| `web/src/App.jsx` | Create, inspect, history, locale, theme |
| `web/src/api.js` | `POST/GET/DELETE /api/urls`; optional `VITE_API_BASE` |
| `web/src/extractCode.js` | Parse a Base62 code or a short URL into a code |
| `web/src/storage.js` | History load/upsert/patch/remove |
| `web/src/theme.js` | Light/dark; `localStorage` `url-shortener.theme`, else OS preference |
| `web/src/i18n.js` | EN / VI copy |
| `web/src/format.js` | Local datetime → ISO for `expiresAt` |
| `web/src/glow.js` | Background glow CSS variables |
| `web/src/components/LinkTicket.jsx` | One short-link card (copy, open, refresh, disable) |
| `web/src/components/ClearableInput.jsx` | Input with clear control |
| `web/vite.config.js` | Port 5173; API proxy |

Tests for `extractCode` live in `test/extractCode.test.js` (imported from `web/src/`).
