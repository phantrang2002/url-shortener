const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const BASE = 62n;

/**
 * Encode a non-negative bigint/number as Base62.
 * @param {bigint|number|string} value
 * @returns {string}
 */
export function encode(value) {
  let n = typeof value === 'bigint' ? value : BigInt(value);
  if (n < 0n) throw new RangeError('Base62 encode requires a non-negative integer');
  if (n === 0n) return '0';

  let out = '';
  while (n > 0n) {
    out = ALPHABET[Number(n % BASE)] + out;
    n /= BASE;
  }
  return out;
}

/**
 * Decode a Base62 string to bigint.
 * @param {string} str
 * @returns {bigint}
 */
export function decode(str) {
  if (typeof str !== 'string' || str.length === 0) {
    throw new TypeError('Base62 decode requires a non-empty string');
  }

  let n = 0n;
  for (const ch of str) {
    const idx = ALPHABET.indexOf(ch);
    if (idx < 0) throw new RangeError(`Invalid Base62 character: ${ch}`);
    n = n * BASE + BigInt(idx);
  }
  return n;
}

export const BASE62_ALPHABET = ALPHABET;
