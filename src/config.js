import 'dotenv/config';

function intEnv(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : fallback;
}

export const config = {
  port: intEnv('PORT', 3000),
  host: process.env.HOST || '0.0.0.0',
  baseUrl: (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  workerId: intEnv('WORKER_ID', 1),
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  mysql: {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: intEnv('MYSQL_PORT', 3306),
    user: process.env.MYSQL_USER || 'urlshort',
    password: process.env.MYSQL_PASSWORD || 'urlshort',
    database: process.env.MYSQL_DATABASE || 'url_shortener',
    connectionLimit: intEnv('MYSQL_POOL_SIZE', 5),
  },

  redis: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: intEnv('REDIS_PORT', 6379),
    url: process.env.REDIS_URL || '',
  },

  cache: {
    ttlSeconds: intEnv('CACHE_TTL_SECONDS', 86400),
    negativeTtlSeconds: intEnv('CACHE_NEGATIVE_TTL_SECONDS', 45),
    l1TtlMs: intEnv('L1_TTL_MS', 15000),
    l1MaxEntries: intEnv('L1_MAX_ENTRIES', 10000),
    softRefreshWindowSeconds: intEnv('CACHE_SOFT_REFRESH_SECONDS', 300),
  },

  clickFlushIntervalMs: intEnv('CLICK_FLUSH_INTERVAL_MS', 2000),
};
