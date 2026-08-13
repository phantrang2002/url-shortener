import { useMemo, useRef, useState } from 'react';
import { createUrl, deactivateUrl, extractCode, getUrlMeta } from './api.js';
import { LinkTicket } from './components/LinkTicket.jsx';
import { toIsoFromLocal } from './format.js';
import { messages } from './i18n.js';
import { loadHistory, patchHistory, removeHistory, upsertHistory } from './storage.js';

const CODE_PATTERN = /^[0-9A-Za-z]{1,16}$/;

export function App() {
  const [locale, setLocale] = useState('en');
  const t = messages[locale];

  const [url, setUrl] = useState('');
  const [expiresLocal, setExpiresLocal] = useState('');
  const [codeInput, setCodeInput] = useState('');

  const [creating, setCreating] = useState(false);
  const [looking, setLooking] = useState(false);
  const [busyCode, setBusyCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [latest, setLatest] = useState(null);
  const [history, setHistory] = useState(() => loadHistory());
  const resultRef = useRef(null);

  const latestView = useMemo(() => {
    if (!latest) return null;
    return history.find((item) => item.code === latest.code) || latest;
  }, [history, latest]);

  const older = useMemo(
    () => history.filter((item) => item.code !== latestView?.code),
    [history, latestView],
  );

  function remember(entry) {
    setHistory((prev) => upsertHistory(prev, entry));
  }

  function showResult() {
    queueMicrotask(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  async function onCreate(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!url.trim()) {
      setError(t.errorEmptyUrl);
      return;
    }

    setCreating(true);
    try {
      const created = await createUrl({
        url: url.trim(),
        expiresAt: toIsoFromLocal(expiresLocal),
      });
      const entry = {
        ...created,
        isActive: true,
        clickCount: 0,
        createdAt: new Date().toISOString(),
      };
      setLatest(entry);
      remember(entry);
      setUrl('');
      setExpiresLocal('');
      showResult();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function onLookup(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    const raw = codeInput.trim();
    if (!raw) {
      setError(t.errorEmptyCode);
      return;
    }

    const code = extractCode(raw);
    if (!CODE_PATTERN.test(code)) {
      setError(t.errorInvalidCode);
      return;
    }

    setLooking(true);
    try {
      const meta = await getUrlMeta(code);
      setLatest(meta);
      remember(meta);
      setNotice(
        t.lookupOk.replace('{code}', meta.code).replace('{clicks}', String(meta.clickCount ?? 0)),
      );
      showResult();
    } catch (err) {
      setError(err.message);
    } finally {
      setLooking(false);
    }
  }

  async function onRefresh(code) {
    setError('');
    setNotice('');
    setBusyCode(code);
    try {
      const meta = await getUrlMeta(code);
      setLatest(meta);
      remember(meta);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyCode('');
    }
  }

  async function onDisable(code) {
    if (!window.confirm(t.confirmDisable)) return;
    setError('');
    setNotice('');
    setBusyCode(code);
    try {
      await deactivateUrl(code);
      setHistory((prev) => patchHistory(prev, code, { isActive: false }));
      setLatest((prev) => (prev && prev.code === code ? { ...prev, isActive: false } : prev));
    } catch (err) {
      if (/not found/i.test(err.message)) {
        setHistory((prev) => removeHistory(prev, code));
      }
      setError(err.message);
    } finally {
      setBusyCode('');
    }
  }

  return (
    <div className="page">
      <header className="top">
        <div>
          <p className="brand">{t.brand}</p>
          <p className="tagline">{t.tagline}</p>
        </div>
        <button
          type="button"
          className="lang"
          onClick={() => setLocale((prev) => (prev === 'en' ? 'vi' : 'en'))}
        >
          {t.lang}
        </button>
      </header>

      <main className="grid">
        <section className="panel">
          <h2>{t.createTitle}</h2>
          <p className="hint">{t.createHint}</p>
          <form onSubmit={onCreate} className="form">
            <label>
              {t.urlLabel}
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder={t.urlPlaceholder}
                autoComplete="url"
                required
              />
            </label>
            <label>
              {t.expiryLabel}
              <input
                type="datetime-local"
                value={expiresLocal}
                onChange={(e) => setExpiresLocal(e.target.value)}
              />
            </label>
            <button type="submit" className="btn btn--primary" disabled={creating}>
              {creating ? t.shortening : t.shorten}
            </button>
          </form>
        </section>

        <section className="panel">
          <h2>{t.lookupTitle}</h2>
          <p className="hint">{t.lookupHint}</p>
          <form onSubmit={onLookup} className="form">
            <label>
              {t.codeLabel}
              <input
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder={t.codePlaceholder}
                autoComplete="off"
                spellCheck="false"
              />
            </label>
            <button type="submit" className="btn btn--primary" disabled={looking}>
              {looking ? t.looking : t.lookup}
            </button>
          </form>
        </section>

        {error && <p className="banner banner--err">{error}</p>}
        {notice && <p className="banner banner--ok">{notice}</p>}

        {latestView && (
          <section className="panel panel--wide" ref={resultRef}>
            <h2>{t.resultTitle}</h2>
            <LinkTicket
              t={t}
              locale={locale}
              item={latestView}
              busy={busyCode === latestView.code}
              onRefresh={onRefresh}
              onDisable={onDisable}
            />
          </section>
        )}

        <section className="panel panel--wide">
          <h2>{t.historyTitle}</h2>
          {older.length === 0 ? (
            <p className="hint">{t.historyEmpty}</p>
          ) : (
            <div className="stack">
              {older.map((item) => (
                <LinkTicket
                  key={item.code}
                  t={t}
                  locale={locale}
                  item={item}
                  busy={busyCode === item.code}
                  onRefresh={onRefresh}
                  onDisable={onDisable}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
