/**
 * Coalesce concurrent async work for the same key (singleflight).
 * Prevents thundering herd on cache miss → DB.
 */
export class Singleflight {
  constructor() {
    /** @type {Map<string, Promise<unknown>>} */
    this.inFlight = new Map();
  }

  /**
   * @template T
   * @param {string} key
   * @param {() => Promise<T>} fn
   * @returns {Promise<T>}
   */
  async do(key, fn) {
    const existing = this.inFlight.get(key);
    if (existing) return /** @type {Promise<T>} */ (existing);

    const promise = (async () => {
      try {
        return await fn();
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }
}

export const urlLookupFlight = new Singleflight();
