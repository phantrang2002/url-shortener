import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { jitteredTtl, shouldEarlyRefresh } from '../src/cache/strategy.js';
import { Singleflight } from '../src/cache/singleflight.js';

describe('cache strategy helpers', () => {
  it('jitteredTtl stays within ~10% of base', () => {
    const base = 1000;
    for (let i = 0; i < 50; i++) {
      const ttl = jitteredTtl(base);
      assert.ok(ttl >= 900 && ttl <= 1100);
    }
  });

  it('shouldEarlyRefresh is false when far from expiry', () => {
    assert.equal(shouldEarlyRefresh(10_000, 300), false);
  });

  it('shouldEarlyRefresh is true when ttl is 0', () => {
    assert.equal(shouldEarlyRefresh(0, 300), true);
  });
});

describe('singleflight', () => {
  it('coalesces concurrent calls for the same key', async () => {
    const sf = new Singleflight();
    let runs = 0;

    const work = () =>
      sf.do('k', async () => {
        runs += 1;
        await new Promise((r) => setTimeout(r, 30));
        return 42;
      });

    const [a, b, c] = await Promise.all([work(), work(), work()]);
    assert.equal(a, 42);
    assert.equal(b, 42);
    assert.equal(c, 42);
    assert.equal(runs, 1);
  });

  it('allows a new flight after the previous finishes', async () => {
    const sf = new Singleflight();
    let runs = 0;
    const work = () =>
      sf.do('k', async () => {
        runs += 1;
        return runs;
      });

    assert.equal(await work(), 1);
    assert.equal(await work(), 2);
  });
});
