/**
 * Snowflake ID generator (64-bit):
 * | 41 bits timestamp ms | 10 bits workerId | 12 bits sequence |
 */
const WORKER_BITS = 10n;
const SEQUENCE_BITS = 12n;
const MAX_WORKER_ID = (1n << WORKER_BITS) - 1n;
const MAX_SEQUENCE = (1n << SEQUENCE_BITS) - 1n;
const WORKER_SHIFT = SEQUENCE_BITS;
const TIMESTAMP_SHIFT = SEQUENCE_BITS + WORKER_BITS;

/** Custom epoch: 2024-01-01T00:00:00.000Z */
export const SNOWFLAKE_EPOCH_MS = Date.UTC(2024, 0, 1);

export class SnowflakeGenerator {
  /**
   * @param {object} opts
   * @param {number|bigint} opts.workerId 0–1023
   * @param {number} [opts.epochMs]
   * @param {() => number} [opts.now]
   */
  constructor({ workerId, epochMs = SNOWFLAKE_EPOCH_MS, now = Date.now } = {}) {
    const id = BigInt(workerId ?? 0);
    if (id < 0n || id > MAX_WORKER_ID) {
      throw new RangeError(`workerId must be between 0 and ${MAX_WORKER_ID}`);
    }
    this.workerId = id;
    this.epochMs = epochMs;
    this.now = now;
    this.sequence = 0n;
    this.lastTimestamp = -1n;
  }

  /**
   * @returns {bigint}
   */
  nextId() {
    let ts = BigInt(this.now()) - BigInt(this.epochMs);

    if (ts < 0n) {
      throw new Error('Clock is before Snowflake epoch');
    }

    if (ts < this.lastTimestamp) {
      const waitMs = Number(this.lastTimestamp - ts) + 1;
      this.#sleep(waitMs);
      ts = BigInt(this.now()) - BigInt(this.epochMs);
      if (ts < this.lastTimestamp) {
        throw new Error('Clock moved backwards; refusing to generate Snowflake ID');
      }
    }

    if (ts === this.lastTimestamp) {
      this.sequence = (this.sequence + 1n) & MAX_SEQUENCE;
      if (this.sequence === 0n) {
        ts = this.#waitNextMillis(this.lastTimestamp);
      }
    } else {
      this.sequence = 0n;
    }

    this.lastTimestamp = ts;

    return (ts << TIMESTAMP_SHIFT) | (this.workerId << WORKER_SHIFT) | this.sequence;
  }

  /**
   * Convenience: next ID as Number-safe string for MySQL BIGINT.
   * @returns {string}
   */
  nextIdString() {
    return this.nextId().toString(10);
  }

  #waitNextMillis(lastTs) {
    let ts = BigInt(this.now()) - BigInt(this.epochMs);
    while (ts <= lastTs) {
      ts = BigInt(this.now()) - BigInt(this.epochMs);
    }
    return ts;
  }

  #sleep(ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      // busy-wait; generation is rare relative to redirects
    }
  }
}

/**
 * Parse a Snowflake ID into components (for debugging).
 * @param {bigint|string|number} id
 */
export function parseSnowflake(id, epochMs = SNOWFLAKE_EPOCH_MS) {
  const n = typeof id === 'bigint' ? id : BigInt(id);
  const sequence = n & MAX_SEQUENCE;
  const workerId = (n >> WORKER_SHIFT) & MAX_WORKER_ID;
  const timestamp = (n >> TIMESTAMP_SHIFT) + BigInt(epochMs);
  return { timestampMs: Number(timestamp), workerId: Number(workerId), sequence: Number(sequence) };
}
