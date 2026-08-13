const KEY = 'url-shortener.history';
const MAX = 40;

export function loadHistory() {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(items) {
  localStorage.setItem(KEY, JSON.stringify(items.slice(0, MAX)));
}

export function upsertHistory(items, entry) {
  const next = [entry, ...items.filter((item) => item.code !== entry.code)];
  saveHistory(next);
  return next;
}

export function patchHistory(items, code, patch) {
  const next = items.map((item) => (item.code === code ? { ...item, ...patch } : item));
  saveHistory(next);
  return next;
}

export function removeHistory(items, code) {
  const next = items.filter((item) => item.code !== code);
  saveHistory(next);
  return next;
}
