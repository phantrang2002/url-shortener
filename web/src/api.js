import { extractCode } from './extractCode.js';

const API_BASE = import.meta.env.VITE_API_BASE ?? '';

export { extractCode };

async function parseBody(res) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
}

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers['content-type']) {
    headers['content-type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });
  const data = await parseBody(res);
  if (!res.ok) {
    throw new Error(data.message || data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function createUrl({ url, expiresAt }) {
  const body = { url };
  if (expiresAt) body.expiresAt = expiresAt;
  return request('/api/urls', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function getUrlMeta(code) {
  return request(`/api/urls/${encodeURIComponent(code)}`);
}

export function deactivateUrl(code) {
  return request(`/api/urls/${encodeURIComponent(code)}`, { method: 'DELETE' });
}
