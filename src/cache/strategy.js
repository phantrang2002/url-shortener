import { config } from '../config.js';
import { getL1 } from './l1.js';
import { getRedis, isRedisAvailable, RedisKeys } from './redis.js';

/**
 * Jittered TTL in seconds: base ± up to 10%.
 * @param {number} baseSeconds
 */
export function jitteredTtl(baseSeconds) {
  const jitter = Math.floor(baseSeconds * 0.1 * Math.random());
  const sign = Math.random() < 0.5 ? -1 : 1;
  return Math.max(1, baseSeconds + sign * jitter);
}

/**
 * Probabilistic early refresh (XFetch-style).
 * Returns true if caller should refresh from DB before hard expiry.
 * @param {number} remainingTtlSeconds
 * @param {number} softWindowSeconds
 */
export function shouldEarlyRefresh(remainingTtlSeconds, softWindowSeconds) {
  if (remainingTtlSeconds <= 0) return true;
  if (remainingTtlSeconds >= softWindowSeconds) return false;
  return Math.random() * softWindowSeconds > remainingTtlSeconds;
}

/**
 * Compute Redis TTL for a URL row, capped by expires_at.
 * @param {{ expiresAt?: string | Date | null }} payload
 */
export function ttlForUrl(payload) {
  let ttl = jitteredTtl(config.cache.ttlSeconds);
  if (payload?.expiresAt) {
    const exp = new Date(payload.expiresAt).getTime();
    const remaining = Math.floor((exp - Date.now()) / 1000);
    if (remaining <= 0) return 1;
    ttl = Math.min(ttl, remaining);
  }
  return ttl;
}

/**
 * @param {object} row
 */
export function rowToCachePayload(row) {
  return {
    id: String(row.id),
    code: row.code,
    longUrl: row.long_url,
    expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
    isActive: Boolean(row.is_active),
  };
}

export function isExpired(payload) {
  if (!payload?.expiresAt) return false;
  return new Date(payload.expiresAt).getTime() <= Date.now();
}

export function isUsable(payload) {
  return Boolean(payload) && payload.isActive !== false && !isExpired(payload);
}

/**
 * Cache-aside helpers with Redis degradation.
 */
export async function cacheGet(code) {
  const l1 = getL1();
  if (l1.has(code)) {
    return { source: 'l1', value: l1.get(code) };
  }

  if (!isRedisAvailable()) {
    return { source: 'none', value: undefined };
  }

  try {
    const redis = getRedis();
    const missKey = RedisKeys.miss(code);
    const missed = await redis.get(missKey);
    if (missed !== null) {
      l1.set(code, null);
      return { source: 'negative', value: null };
    }

    const raw = await redis.get(RedisKeys.url(code));
    if (raw === null) {
      return { source: 'none', value: undefined };
    }

    const value = JSON.parse(raw);
    l1.set(code, value);

    // Probabilistic early refresh signal (caller may revalidate)
    let earlyRefresh = false;
    try {
      const ttl = await redis.ttl(RedisKeys.url(code));
      if (ttl > 0) {
        earlyRefresh = shouldEarlyRefresh(ttl, config.cache.softRefreshWindowSeconds);
      }
    } catch {
      // ignore ttl probe failures
    }

    return { source: 'redis', value, earlyRefresh };
  } catch (err) {
    console.warn('[cache] get failed:', err.message);
    return { source: 'none', value: undefined };
  }
}

export async function cacheSet(code, payload) {
  const l1 = getL1();
  l1.set(code, payload);

  if (!isRedisAvailable() || payload === null) {
    if (payload === null) {
      await cacheSetNegative(code);
    }
    return;
  }

  try {
    const redis = getRedis();
    const ttl = ttlForUrl(payload);
    await redis
      .multi()
      .set(RedisKeys.url(code), JSON.stringify(payload), 'EX', ttl)
      .del(RedisKeys.miss(code))
      .exec();
  } catch (err) {
    console.warn('[cache] set failed:', err.message);
  }
}

export async function cacheSetNegative(code) {
  const l1 = getL1();
  l1.set(code, null);

  if (!isRedisAvailable()) return;

  try {
    const redis = getRedis();
    await redis.set(
      RedisKeys.miss(code),
      '1',
      'EX',
      jitteredTtl(config.cache.negativeTtlSeconds),
    );
  } catch (err) {
    console.warn('[cache] negative set failed:', err.message);
  }
}

export async function cacheInvalidate(code) {
  getL1().delete(code);
  if (!isRedisAvailable()) return;
  try {
    const redis = getRedis();
    await redis.del(RedisKeys.url(code), RedisKeys.miss(code));
  } catch (err) {
    console.warn('[cache] invalidate failed:', err.message);
  }
}

/**
 * Buffer a click in Redis (eventual consistency for counters).
 */
export async function bufferClick(code) {
  if (!isRedisAvailable()) return false;
  try {
    const redis = getRedis();
    await redis
      .multi()
      .incr(RedisKeys.clicks(code))
      .sadd(RedisKeys.clicksSet, code)
      .exec();
    return true;
  } catch (err) {
    console.warn('[cache] click buffer failed:', err.message);
    return false;
  }
}
