import { useState } from 'react';
import { formatDate } from '../format.js';

export function LinkTicket({ t, locale, item, busy, onRefresh, onDisable }) {
  const [copied, setCopied] = useState(false);
  const active = item.isActive !== false;
  const clicks = item.clickCount;

  async function copy() {
    try {
      await navigator.clipboard.writeText(item.shortUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <article className={`ticket ${active ? '' : 'ticket--gone'}`}>
      <div className="ticket__meta">
        <span className={`pill ${active ? 'pill--ok' : 'pill--off'}`}>
          {active ? t.active : t.inactive}
        </span>
        {typeof clicks === 'number' && (
          <span className="pill pill--mute">
            {t.clicks} {clicks}
          </span>
        )}
      </div>

      <p className="ticket__code">{item.code}</p>
      <a className="ticket__short" href={item.shortUrl} target="_blank" rel="noreferrer">
        {item.shortUrl}
      </a>
      <p className="ticket__long" title={item.longUrl}>
        {item.longUrl}
      </p>

      <dl className="ticket__dates">
        <div>
          <dt>{t.created}</dt>
          <dd>{formatDate(item.createdAt, locale) || '—'}</dd>
        </div>
        <div>
          <dt>{t.expires}</dt>
          <dd>{formatDate(item.expiresAt, locale) || t.never}</dd>
        </div>
      </dl>

      {active && (
        <div className="ticket__actions">
          <button type="button" className="btn btn--ghost" onClick={copy}>
            {copied ? t.copied : t.copy}
          </button>
          <a className="btn btn--ghost" href={item.shortUrl} target="_blank" rel="noreferrer">
            {t.open}
          </a>
          {onRefresh && (
            <button type="button" className="btn btn--ghost" onClick={() => onRefresh(item.code)} disabled={busy}>
              {t.refresh}
            </button>
          )}
          {onDisable && (
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => onDisable(item.code)}
              disabled={busy}
            >
              {busy ? t.disabling : t.disable}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
