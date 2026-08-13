import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { extractCode } from '../web/src/extractCode.js';

describe('extractCode', () => {
  it('keeps a raw Base62 code', () => {
    assert.equal(extractCode('PZZfJRZEaO'), 'PZZfJRZEaO');
  });

  it('reads the code from a short URL', () => {
    assert.equal(extractCode('http://localhost:3000/PZZfJRZEaO'), 'PZZfJRZEaO');
    assert.equal(extractCode('http://127.0.0.1:3000/PZZfJRZEaO/'), 'PZZfJRZEaO');
    assert.equal(extractCode('localhost:3000/PZZfJRZEaO'), 'PZZfJRZEaO');
  });

  it('returns empty for blank or host-only input', () => {
    assert.equal(extractCode(''), '');
    assert.equal(extractCode('   '), '');
    assert.equal(extractCode('http://localhost:3000'), '');
  });
});
