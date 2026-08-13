const CODE_PATTERN = /^[0-9A-Za-z]{1,16}$/;

function looksLikeUrl(value) {
  return /:\/\//.test(value) || /^https?:/i.test(value) || /^localhost\b/i.test(value) || /^127\.\d/.test(value);
}

function withProtocol(value) {
  if (/:\/\//.test(value) || /^https?:/i.test(value)) return value;
  return `http://${value}`;
}

/**
 * Accept a raw Base62 code or a short URL and return the code, or ''.
 */
export function extractCode(input) {
  const raw = (input || '').trim();
  if (!raw) return '';
  if (CODE_PATTERN.test(raw)) return raw;

  if (looksLikeUrl(raw)) {
    try {
      const parsed = new URL(withProtocol(raw));
      const last = parsed.pathname.split('/').filter(Boolean).pop() || '';
      return CODE_PATTERN.test(last) ? last : '';
    } catch {
      return '';
    }
  }

  const tail = raw.split(/[/?#]/).filter(Boolean).pop() || '';
  return CODE_PATTERN.test(tail) ? tail : '';
}
