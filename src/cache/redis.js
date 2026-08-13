import Redis from 'ioredis';
import { config } from '../config.js';
import { log } from '../logger.js';

/** @type {import('ioredis').Redis | null} */
let client = null;
let redisAvailable = true;

export function getRedis() {
  if (!client) {
    const opts = {
      maxRetriesPerRequest: 1,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy(times) {
        if (times > 3) return null;
        return Math.min(times * 200, 1000);
      },
    };

    client = config.redis.url
      ? new Redis(config.redis.url, opts)
      : new Redis({
          host: config.redis.host,
          port: config.redis.port,
          ...opts,
        });

    client.on('error', (err) => {
      redisAvailable = false;
      log.warn('redis', err.message);
    });
    client.on('connect', () => {
      redisAvailable = true;
    });
  }
  return client;
}

export function isRedisAvailable() {
  return redisAvailable && client !== null;
}

export async function connectRedis() {
  const redis = getRedis();
  try {
    if (redis.status === 'wait' || redis.status === 'end') {
      await redis.connect();
    }
    await redis.ping();
    redisAvailable = true;
    log.info('redis', 'connected', {
      host: config.redis.url || `${config.redis.host}:${config.redis.port}`,
    });
  } catch (err) {
    redisAvailable = false;
    log.warn('redis', `unavailable, degrading to DB+L1: ${err.message}`);
  }
  return redis;
}

export async function closeRedis() {
  if (client) {
    const redis = client;
    client = null;
    try {
      await Promise.race([
        redis.quit(),
        new Promise((_, reject) => {
          setTimeout(() => reject(new Error('quit timeout')), 1000);
        }),
      ]);
    } catch {
      redis.disconnect();
    }
  }
}

export const RedisKeys = {
  url: (code) => `url:${code}`,
  miss: (code) => `url:miss:${code}`,
  clicks: (code) => `clicks:${code}`,
  clicksSet: 'clicks:pending',
};
