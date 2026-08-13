import { useEffect, useMemo, useRef, useState } from 'react';
import { createUrl, deactivateUrl, extractCode, getUrlMeta } from './api.js';
import { ClearableInput } from './components/ClearableInput.jsx';
import { LinkTicket } from './components/LinkTicket.jsx';
import { toIsoFromLocal } from './format.js';
import { messages } from './i18n.js';
import { loadHistory, patchHistory, removeHistory, upsertHistory } from './storage.js';
import { applyTheme, hasSavedTheme, loadTheme, subscribeSystemTheme } from './theme.js';

const CODE_PATTERN = /^[0-9A-Za-z]{1,16}$/;

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p className="field-error" id={id} role="alert">
      {message}
    </p>
  );
}

export function App() {
  const [locale, setLocale] = useState('en');
  const [theme, setTheme] = useState(() => loadTheme());
  const t = messages[locale];
  const nextTheme = theme === 'dark' ? 'light' : 'dark';

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (hasSavedTheme()) return undefined;
    return subscribeSystemTheme(setTheme);
  }, [theme]);

  const [url, setUrl] = useState('');
  const [expiresLocal, setExpiresLocal] = useState('');
  const [codeInput, setCodeInput] = useState('');

  const [creating, setCreating] = useState(false);
  const [looking, setLooking] = useState(false);
  const [busyCode, setBusyCode] = useState('');
  const [urlError, setUrlError] = useState('');
  const [expiresError, setExpiresError] = useState('');
  const [codeError, setCodeError] = useState('');
  const [actionError, setActionError] = useState('');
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

  function clearCreateErrors() {
    setUrlError('');
    setExpiresError('');
  }

  function validateCreate() {
    let ok = true;
    const trimmed = url.trim();
    if (!trimmed) {
      setUrlError(t.errorEmptyUrl);
      ok = false;
    } else {
      try {
        const parsed = new URL(trimmed);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          setUrlError(t.errorInvalidUrl);
          ok = false;
        }
      } catch {
        setUrlError(t.errorInvalidUrl);
        ok = false;
      }
    }

    if (expiresLocal) {
      const iso = toIsoFromLocal(expiresLocal);
      if (!iso || new Date(iso).getTime() <= Date.now()) {
        setExpiresError(t.errorExpiryPast);
        ok = false;
      }
    }

    return ok;
  }

  async function onCreate(event) {
    event.preventDefault();
    clearCreateErrors();
    setActionError('');
    setNotice('');
    if (!validateCreate()) return;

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
      const message = err.message || '';
      if (/expires/i.test(message)) setExpiresError(message);
      else setUrlError(message);
    } finally {
      setCreating(false);
    }
  }

  async function onLookup(event) {
    event.preventDefault();
    setCodeError('');
    setActionError('');
    setNotice('');
    const raw = codeInput.trim();
    if (!raw) {
      setCodeError(t.errorEmptyCode);
      return;
    }

    const code = extractCode(raw);
    if (!CODE_PATTERN.test(code)) {
      setCodeError(t.errorInvalidCode);
      return;
    }

    const known = history.find((item) => item.code === code);
    if (known?.isActive === false) {
      setCodeError(t.errorInactiveCode);
      return;
    }

    setLooking(true);
    try {
      const meta = await getUrlMeta(code);
      if (meta.isActive === false) {
        remember(meta);
        setLatest((prev) => (prev && prev.code === meta.code ? meta : prev));
        setCodeError(t.errorInactiveCode);
        return;
      }
      setLatest(meta);
      remember(meta);
      setNotice(
        t.lookupOk.replace('{code}', meta.code).replace('{clicks}', String(meta.clickCount ?? 0)),
      );
      showResult();
    } catch (err) {
      setCodeError(err.message);
    } finally {
      setLooking(false);
    }
  }

  async function onRefresh(code) {
    setActionError('');
    setNotice('');
    const known = history.find((item) => item.code === code);
    if (known?.isActive === false) return;

    setBusyCode(code);
    try {
      const meta = await getUrlMeta(code);
      if (meta.isActive === false) {
        remember(meta);
        setLatest((prev) => (prev && prev.code === meta.code ? meta : prev));
        return;
      }
      setLatest(meta);
      remember(meta);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyCode('');
    }
  }

  async function onDisable(code) {
    if (!window.confirm(t.confirmDisable)) return;
    setActionError('');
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
      setActionError(err.message);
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
        <div className="top__actions">
          <button
            type="button"
            className="chip"
            onClick={() => {
              setTheme(nextTheme);
              applyTheme(nextTheme, { persist: true });
            }}
            aria-label={nextTheme === 'light' ? t.themeToLight : t.themeToDark}
          >
            {nextTheme === 'light' ? t.themeLight : t.themeDark}
          </button>
          <button
            type="button"
            className="chip"
            onClick={() => setLocale((prev) => (prev === 'en' ? 'vi' : 'en'))}
          >
            {t.lang}
          </button>
        </div>
      </header>

      <main className="grid">
        <section className="panel">
          <h2>{t.createTitle}</h2>
          <p className="hint">{t.createHint}</p>
          <form onSubmit={onCreate} className="form" noValidate>
            <label>
              {t.urlLabel}
              <ClearableInput
                type="url"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (urlError) setUrlError('');
                }}
                onClear={() => {
                  setUrl('');
                  if (urlError) setUrlError('');
                }}
                clearLabel={t.clear}
                placeholder={t.urlPlaceholder}
                autoComplete="url"
                error={urlError}
                aria-invalid={Boolean(urlError)}
                aria-describedby={urlError ? 'url-error' : undefined}
              />
              <FieldError id="url-error" message={urlError} />
            </label>
            <label>
              {t.expiryLabel}
              <ClearableInput
                type="datetime-local"
                value={expiresLocal}
                onChange={(e) => {
                  setExpiresLocal(e.target.value);
                  if (expiresError) setExpiresError('');
                }}
                onClear={() => {
                  setExpiresLocal('');
                  if (expiresError) setExpiresError('');
                }}
                clearLabel={t.clear}
                error={expiresError}
                aria-invalid={Boolean(expiresError)}
                aria-describedby={expiresError ? 'expires-error' : undefined}
              />
              <FieldError id="expires-error" message={expiresError} />
            </label>
            <button type="submit" className="btn btn--primary" disabled={creating}>
              {creating ? t.shortening : t.shorten}
            </button>
          </form>
        </section>

        <section className="panel">
          <h2>{t.lookupTitle}</h2>
          <p className="hint">{t.lookupHint}</p>
          <form onSubmit={onLookup} className="form" noValidate>
            <label>
              {t.codeLabel}
              <ClearableInput
                value={codeInput}
                onChange={(e) => {
                  setCodeInput(e.target.value);
                  if (codeError) setCodeError('');
                }}
                onClear={() => {
                  setCodeInput('');
                  if (codeError) setCodeError('');
                }}
                clearLabel={t.clear}
                placeholder={t.codePlaceholder}
                autoComplete="off"
                spellCheck="false"
                error={codeError}
                aria-invalid={Boolean(codeError)}
                aria-describedby={codeError ? 'code-error' : undefined}
              />
              <FieldError id="code-error" message={codeError} />
            </label>
            <button type="submit" className="btn btn--primary" disabled={looking}>
              {looking ? t.looking : t.lookup}
            </button>
          </form>
        </section>

        {notice && <p className="banner banner--ok">{notice}</p>}
        {actionError && <p className="banner banner--err">{actionError}</p>}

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
