import { z } from 'zod';
import { config } from '../config.js';
import { log } from '../logger.js';
import {
  bufferClick,
  cacheGet,
  cacheInvalidate,
  cacheSet,
  cacheSetNegative,
  isExpired,
  isUsable,
  rowToCachePayload,
} from '../cache/strategy.js';
import { urlLookupFlight } from '../cache/singleflight.js';
import { getPool } from '../db/pool.js';
import { encode as base62Encode } from '../id/base62.js';
import { SnowflakeGenerator } from '../id/snowflake.js';

const createSchema = z.object({
  url: z.string().url().max(2048),
  expiresAt: z.string().datetime().optional().nullable(),
});

const snowflake = new SnowflakeGenerator({ workerId: config.workerId });

function assertSafeUrl(urlString) {
  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    const err = new Error('Invalid URL');
    err.statusCode = 400;
    throw err;
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    const err = new Error('Only http and https URLs are allowed');
    err.statusCode = 400;
    throw err;
  }

  const host = parsed.hostname.toLowerCase();
  const blocked = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1', 'metadata.google.internal']);
  if (blocked.has(host) || host.endsWith('.localhost') || host.startsWith('169.254.')) {
    const err = new Error('URL host is not allowed');
    err.statusCode = 400;
    throw err;
  }

  return parsed.toString();
}

function isValidCode(code) {
  return typeof code === 'string' && /^[0-9A-Za-z]+$/.test(code) && code.length <= 16;
}

/**
 * Create a short URL (write path): Snowflake → Base62 → MySQL → Redis write-through.
 */
export async function createUrl(input) {
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) {
    const err = new Error(parsed.error.errors[0]?.message || 'Invalid body');
    err.statusCode = 400;
    throw err;
  }

  const longUrl = assertSafeUrl(parsed.data.url);
  const expiresAt = parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null;
  if (expiresAt && expiresAt.getTime() <= Date.now()) {
    const err = new Error('expiresAt must be in the future');
    err.statusCode = 400;
    throw err;
  }

  const id = snowflake.nextId();
  const code = base62Encode(id);
  const pool = getPool();

  await pool.execute(
    `INSERT INTO urls (id, code, long_url, expires_at, is_active, click_count)
     VALUES (:id, :code, :longUrl, :expiresAt, 1, 0)`,
    {
      id: id.toString(10),
      code,
      longUrl,
      expiresAt,
    },
  );

  const payload = {
    id: id.toString(10),
    code,
    longUrl,
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
    isActive: true,
  };

  await cacheSet(code, payload);

  return {
    id: payload.id,
    code,
    shortUrl: `${config.baseUrl}/${code}`,
    longUrl,
    expiresAt: payload.expiresAt,
  };
}

async function loadFromDb(code) {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT id, code, long_url, expires_at, is_active, click_count, created_at
     FROM urls WHERE code = :code LIMIT 1`,
    { code },
  );
  return rows[0] || null;
}

/**
 * Fetch from DB under singleflight; populate or negative-cache as needed.
 * @returns {Promise<'not_found' | 'gone' | object>}
 */
async function fetchAndCache(code) {
  return urlLookupFlight.do(code, async () => {
    log.info('mysql', `SELECT ${code}`);
    const row = await loadFromDb(code);
    if (!row) {
      await cacheSetNegative(code);
      return 'not_found';
    }

    const fresh = rowToCachePayload(row);
    if (!fresh.isActive) {
      await cacheInvalidate(code);
      return 'gone';
    }
    if (isExpired(fresh)) {
      await cacheInvalidate(code);
      return 'gone';
    }

    await cacheSet(code, fresh);
    return fresh;
  });
}

/**
 * Resolve short code for redirect (read path): L1 → Redis → MySQL + singleflight.
 */
export async function resolveUrl(code) {
  if (!isValidCode(code)) {
    return { status: 'not_found' };
  }

  const cached = await cacheGet(code);

  if (cached.value === null) {
    return { status: 'not_found' };
  }

  if (cached.value !== undefined && isUsable(cached.value)) {
    if (cached.earlyRefresh) {
      log.info('redis', `REFRESH ${code}  (serve cache, reload DB in background)`);
      void fetchAndCache(code);
    }
    void bufferClick(code);
    return { status: 'ok', payload: cached.value, source: cached.source };
  }

  const result = await fetchAndCache(code);
  if (result === 'not_found') return { status: 'not_found' };
  if (result === 'gone') return { status: 'gone' };

  void bufferClick(code);
  return { status: 'ok', payload: result, source: 'db' };
}

/**
 * Soft-delete + cache invalidate.
 */
export async function deactivateUrl(code) {
  if (!isValidCode(code)) {
    const err = new Error('URL not found');
    err.statusCode = 404;
    throw err;
  }

  const pool = getPool();
  const [result] = await pool.execute(
    `UPDATE urls SET is_active = 0 WHERE code = :code AND is_active = 1`,
    { code },
  );

  await cacheInvalidate(code);

  if (result.affectedRows === 0) {
    const err = new Error('URL not found or already inactive');
    err.statusCode = 404;
    throw err;
  }

  return { code, isActive: false };
}

export async function getUrlWithStats(code) {
  if (!isValidCode(code)) return null;

  const row = await loadFromDb(code);
  if (!row) return null;

  const payload = rowToCachePayload(row);
  return {
    ...payload,
    clickCount: Number(row.click_count),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    shortUrl: `${config.baseUrl}/${row.code}`,
  };
}
