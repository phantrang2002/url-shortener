import { LRUCache } from 'lru-cache';
import { config } from '../config.js';

/**
 * In-process L1 cache for hottest short codes.
 * Bounds stale window and absorbs Redis hot-key pressure.
 */
export function createL1Cache() {
  return new LRUCache({
    max: config.cache.l1MaxEntries,
    ttl: config.cache.l1TtlMs,
    allowStale: false,
    updateAgeOnGet: true,
  });
}

/** @type {LRUCache<string, object | null> | null} */
let shared = null;

export function getL1() {
  if (!shared) shared = createL1Cache();
  return shared;
}

export function clearL1() {
  getL1().clear();
}
