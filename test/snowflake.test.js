import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SnowflakeGenerator, parseSnowflake, SNOWFLAKE_EPOCH_MS } from '../src/id/snowflake.js';
import { encode, decode } from '../src/id/base62.js';

describe('snowflake', () => {
  it('rejects invalid workerId', () => {
    assert.throws(() => new SnowflakeGenerator({ workerId: -1 }), /workerId/);
    assert.throws(() => new SnowflakeGenerator({ workerId: 1024 }), /workerId/);
  });

  it('generates unique monotonically increasing ids for same ms sequence', () => {
    let t = SNOWFLAKE_EPOCH_MS + 1_000_000;
    const gen = new SnowflakeGenerator({
      workerId: 7,
      now: () => t,
    });

    const a = gen.nextId();
    const b = gen.nextId();
    assert.ok(b > a);

    const pa = parseSnowflake(a);
    const pb = parseSnowflake(b);
    assert.equal(pa.workerId, 7);
    assert.equal(pb.workerId, 7);
    assert.equal(pa.sequence, 0);
    assert.equal(pb.sequence, 1);
  });

  it('rolls sequence into next millisecond when exhausted', () => {
    let t = SNOWFLAKE_EPOCH_MS + 5_000;
    const gen = new SnowflakeGenerator({
      workerId: 1,
      now: () => t,
    });

    for (let i = 0; i < 4096; i++) {
      gen.nextId();
    }
    // next call should advance time in generator via wait loop — bump clock
    t += 1;
    const id = gen.nextId();
    const p = parseSnowflake(id);
    assert.equal(p.sequence, 0);
  });

  it('snowflake → base62 → snowflake round-trip', () => {
    const gen = new SnowflakeGenerator({ workerId: 42 });
    const id = gen.nextId();
    const code = encode(id);
    assert.equal(decode(code), id);
    assert.ok(code.length <= 11);
  });

  it('different workers produce different ids at same timestamp', () => {
    const ts = SNOWFLAKE_EPOCH_MS + 42_000;
    const a = new SnowflakeGenerator({ workerId: 1, now: () => ts });
    const b = new SnowflakeGenerator({ workerId: 2, now: () => ts });
    assert.notEqual(a.nextId(), b.nextId());
  });
});
