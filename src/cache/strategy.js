import { config } from '../config.js';
import { log } from '../logger.js';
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

function l1Meta(l1, code, ttlMs = l1.getRemainingTTL?.(code)) {
  return {
    ttl: Number.isFinite(ttlMs) ? `${ttlMs}ms` : undefined,
    size: `${l1.size}/${l1.max}`,
  };
}

/**
 * Cache-aside helpers with Redis degradation.
 */
export async function cacheGet(code) {
  const l1 = getL1();
  if (l1.has(code)) {
    const remainingMs = l1.getRemainingTTL?.(code);
    const value = l1.get(code);
    log.info('l1', `HIT  ${code}${value === null ? '  (negative)' : ''}`, l1Meta(l1, code, remainingMs));
    return { source: 'l1', value };
  }

  log.info('l1', `MISS ${code}`, { size: `${l1.size}/${l1.max}` });

  if (!isRedisAvailable()) {
    log.info('redis', 'SKIP unavailable — falling through to DB');
    return { source: 'none', value: undefined };
  }

  try {
    const redis = getRedis();
    const missKey = RedisKeys.miss(code);
    const missed = await redis.get(missKey);
    if (missed !== null) {
      log.info('redis', `HIT  ${missKey}  (negative)`);
      l1.set(code, null);
      log.info('l1', `SET  ${code}  (negative from Redis)`, l1Meta(l1, code));
      return { source: 'negative', value: null };
    }

    const urlKey = RedisKeys.url(code);
    const raw = await redis.get(urlKey);
    if (raw === null) {
      log.info('redis', `MISS ${urlKey}`);
      return { source: 'none', value: undefined };
    }

    const value = JSON.parse(raw);
    let ttl;
    let earlyRefresh = false;
    try {
      ttl = await redis.ttl(urlKey);
      if (ttl > 0) {
        earlyRefresh = shouldEarlyRefresh(ttl, config.cache.softRefreshWindowSeconds);
      }
    } catch {
      // ignore ttl probe failures
    }

    log.info('redis', `HIT  ${urlKey}`, {
      ttl: ttl > 0 ? `${ttl}s` : undefined,
      fill: 'l1',
      earlyRefresh: earlyRefresh || undefined,
    });
    l1.set(code, value);
    log.info('l1', `SET  ${code}  (from Redis)`, l1Meta(l1, code));

    return { source: 'redis', value, earlyRefresh };
  } catch (err) {
    log.warn('cache', `get failed: ${err.message}`);
    return { source: 'none', value: undefined };
  }
}

export async function cacheSet(code, payload) {
  if (payload === null) {
    await cacheSetNegative(code);
    return;
  }

  const l1 = getL1();
  l1.set(code, payload);
  log.info('l1', `SET  ${code}`, l1Meta(l1, code));

  if (!isRedisAvailable()) {
    log.info('redis', 'SKIP unavailable — L1 only');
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
    log.info('redis', `SET  ${RedisKeys.url(code)}`, { ttl: `${ttl}s` });
  } catch (err) {
    log.warn('cache', `set failed: ${err.message}`);
  }
}

export async function cacheSetNegative(code) {
  const l1 = getL1();
  l1.set(code, null);
  log.info('l1', `SET  ${code}  (negative)`, l1Meta(l1, code));

  if (!isRedisAvailable()) {
    log.info('redis', 'SKIP unavailable — L1 negative only');
    return;
  }

  try {
    const redis = getRedis();
    const ttl = jitteredTtl(config.cache.negativeTtlSeconds);
    await redis.set(RedisKeys.miss(code), '1', 'EX', ttl);
    log.info('redis', `SET  ${RedisKeys.miss(code)}  (negative)`, { ttl: `${ttl}s` });
  } catch (err) {
    log.warn('cache', `negative set failed: ${err.message}`);
  }
}

export async function cacheInvalidate(code) {
  getL1().delete(code);
  log.info('l1', `DEL  ${code}`);
  if (!isRedisAvailable()) {
    log.info('redis', 'SKIP unavailable — L1 deleted only');
    return;
  }
  try {
    const redis = getRedis();
    await redis.del(RedisKeys.url(code), RedisKeys.miss(code));
    log.info('redis', `DEL  ${RedisKeys.url(code)}, ${RedisKeys.miss(code)}`);
  } catch (err) {
    log.warn('cache', `invalidate failed: ${err.message}`);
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
    log.info('redis', `INCR ${RedisKeys.clicks(code)}`);
    return true;
  } catch (err) {
    log.warn('cache', `click buffer failed: ${err.message}`);
    return false;
  }
}
