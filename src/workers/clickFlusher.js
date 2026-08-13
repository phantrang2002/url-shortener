import { config } from '../config.js';
import { getRedis, isRedisAvailable, RedisKeys } from '../cache/redis.js';
import { getPool } from '../db/pool.js';
import { log } from '../logger.js';

/**
 * Flush buffered Redis click counters into MySQL in batches.
 * Keeps redirect path free of MySQL writes (read-heavy friendly).
 */
export async function flushClicksOnce() {
  if (!isRedisAvailable()) return { flushed: 0 };

  const redis = getRedis();
  const codes = await redis.smembers(RedisKeys.clicksSet);
  if (!codes.length) return { flushed: 0 };

  const pool = getPool();
  let flushed = 0;

  for (const code of codes) {
    const key = RedisKeys.clicks(code);
    const raw = await redis.get(key);
    const delta = Number.parseInt(raw || '0', 10);
    if (!Number.isFinite(delta) || delta <= 0) {
      await redis.srem(RedisKeys.clicksSet, code);
      continue;
    }

    // Atomically take delta: DECRBY then fix if raced
    const remaining = await redis.decrby(key, delta);
    let applied = delta;
    if (remaining < 0) {
      // overshot — put back the overshoot and apply only what existed
      await redis.incrby(key, -remaining);
      applied = delta + remaining;
    }

    if (applied > 0) {
      await pool.execute(
        `UPDATE urls SET click_count = click_count + :delta WHERE code = :code`,
        { delta: applied, code },
      );
      flushed += 1;
    }

    const left = await redis.get(key);
    if (!left || left === '0') {
      await redis.multi().del(key).srem(RedisKeys.clicksSet, code).exec();
    }
  }

  return { flushed };
}

export function startClickFlusher() {
  const interval = config.clickFlushIntervalMs;
  const timer = setInterval(() => {
    flushClicksOnce().catch((err) => {
      log.warn('flusher', err.message);
    });
  }, interval);
  timer.unref?.();
  return () => clearInterval(timer);
}
