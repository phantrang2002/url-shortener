import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decode, encode, BASE62_ALPHABET } from '../src/id/base62.js';

describe('base62', () => {
  it('encodes 0 as "0"', () => {
    assert.equal(encode(0), '0');
    assert.equal(encode(0n), '0');
  });

  it('round-trips small and large values', () => {
    const values = [1n, 61n, 62n, 1000n, 2n ** 40n, 2n ** 63n - 1n];
    for (const v of values) {
      assert.equal(decode(encode(v)), v);
    }
  });

  it('uses only alphabet characters', () => {
    const s = encode(1234567890123456789n);
    for (const ch of s) {
      assert.ok(BASE62_ALPHABET.includes(ch));
    }
  });

  it('rejects invalid characters', () => {
    assert.throws(() => decode('abc!'), /Invalid Base62/);
  });

  it('rejects negative values', () => {
    assert.throws(() => encode(-1), /non-negative/);
  });
});
