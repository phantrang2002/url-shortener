import { Writable } from 'node:stream';

const LEVEL_BY_NUM = {
  10: 'trace',
  20: 'debug',
  30: 'info',
  40: 'warn',
  50: 'error',
  60: 'fatal',
};

const LEVEL_NUM = { debug: 20, info: 30, warn: 40, error: 50 };

const LEVEL_META = {
  trace: { label: 'TRACE', color: '\x1b[90m' },
  debug: { label: 'DEBUG', color: '\x1b[34m' },
  info: { label: 'INFO ', color: '\x1b[36m' },
  warn: { label: 'WARN ', color: '\x1b[33m' },
  error: { label: 'ERROR', color: '\x1b[31m' },
  fatal: { label: 'FATAL', color: '\x1b[35m' },
};

const TAG_COLOR = {
  http: '\x1b[36m',
  l1: '\x1b[34m',
  redis: '\x1b[35m',
  cache: '\x1b[34m',
  mysql: '\x1b[32m',
  flusher: '\x1b[33m',
  app: '\x1b[37m',
};

const RESET = '\x1b[0m';
const DIM = '\x1b[2m';
const BOLD = '\x1b[1m';

const PINO_SKIP = new Set([
  'level',
  'time',
  'pid',
  'hostname',
  'msg',
  'message',
  'v',
  'tag',
  'reqId',
  'req',
  'res',
  'responseTime',
  'err',
  'error',
]);

const useColor = Boolean(process.stdout.isTTY) && process.env.NO_COLOR !== '1';
const DETAIL_INDENT = ' '.repeat(32);

function paint(color, text) {
  if (!useColor || !color) return text;
  return `${color}${text}${RESET}`;
}

function formatTime(ms) {
  const d = new Date(typeof ms === 'number' ? ms : Date.now());
  return d.toISOString().replace('T', ' ').slice(0, 23);
}

function inferTag(obj) {
  if (typeof obj.tag === 'string' && obj.tag) return obj.tag;
  if (obj.req || obj.res) return 'http';
  return 'app';
}

function levelNameFrom(value) {
  if (typeof value === 'string') return value.toLowerCase();
  return LEVEL_BY_NUM[value] || 'info';
}

function httpLine(obj) {
  if (obj.req && obj.msg === 'incoming request') {
    return `${obj.req.method} ${obj.req.url}`;
  }
  if (obj.msg === 'request completed' && obj.res) {
    const ms = typeof obj.responseTime === 'number' ? obj.responseTime.toFixed(1) : '?';
    return `${obj.res.statusCode}  ${ms}ms`;
  }
  if (obj.method && obj.url && obj.status != null) {
    const ms = obj.ms != null ? `  ${obj.ms}ms` : '';
    return `${obj.method} ${obj.url}  →  ${obj.status}${ms}`;
  }
  return obj.msg || obj.message || '';
}

function extraLines(obj, level) {
  const lines = [];
  const showStack = level === 'error' || level === 'fatal' || obj.level >= 50 || obj.status >= 500;

  const err = obj.err || obj.error;
  if (err) {
    const message = typeof err === 'string' ? err : err.message;
    if (message) lines.push(['error', message]);
    const stack = typeof err === 'object' ? err.stack : undefined;
    if (stack && showStack) {
      for (const row of String(stack).split('\n').slice(1)) {
        lines.push(['stack', row.trimEnd()]);
      }
    }
  }

  for (const [key, value] of Object.entries(obj)) {
    if (PINO_SKIP.has(key)) continue;
    if (['method', 'url', 'status', 'ms'].includes(key) && (obj.tag === 'http' || obj.method)) {
      continue;
    }
    if (value === undefined) continue;
    let printed;
    try {
      printed = typeof value === 'string' ? value : JSON.stringify(value);
    } catch {
      printed = String(value);
    }
    lines.push([key, printed]);
  }

  return lines;
}

function writeRecord(level, tag, msg, extras, time, reqId) {
  const meta = LEVEL_META[level] || LEVEL_META.info;
  const tagLabel = `[${tag}]`.padEnd(10);
  const req = reqId ? paint(DIM, `  ${reqId}`) : '';

  process.stdout.write(
    `${paint(DIM, formatTime(time))}  ` +
      `${paint(meta.color, meta.label)}  ` +
      `${paint(BOLD + (TAG_COLOR[tag] || ''), tagLabel)} ` +
      `${msg}${req}\n`,
  );

  for (const [key, value] of extras) {
    process.stdout.write(`${DETAIL_INDENT}${paint(DIM, key.padEnd(8))} ${value}\n`);
  }

  process.stdout.write('\n');
}

export function renderPinoRecord(obj) {
  const level = levelNameFrom(obj.level);
  const tag = inferTag(obj);
  writeRecord(level, tag, httpLine(obj), extraLines(obj, level), obj.time, obj.reqId);
}

export function createPrettyStream() {
  const stream = new Writable({
    write(chunk, _enc, cb) {
      try {
        const text = String(chunk);
        for (const line of text.split('\n')) {
          if (!line.trim()) continue;
          try {
            renderPinoRecord(JSON.parse(line));
          } catch {
            process.stdout.write(`${line}\n\n`);
          }
        }
        cb();
      } catch (err) {
        cb(err);
      }
    },
  });
  // pino/Fastify call this on close; without it `app.close()` can hang.
  stream.flush = (cb) => {
    cb?.();
  };
  stream.flushSync = () => {};
  return stream;
}

export function isJsonLogs() {
  return process.env.LOG_FORMAT === 'json' || process.env.NODE_ENV === 'production';
}

export function createFastifyLoggerOptions() {
  const level = process.env.LOG_LEVEL || 'info';
  if (isJsonLogs()) return { level };
  return { level, stream: createPrettyStream() };
}

function emit(level, tag, msg, extra) {
  if (isJsonLogs()) {
    process.stdout.write(
      `${JSON.stringify({
        level: LEVEL_NUM[level] || 30,
        time: Date.now(),
        tag,
        msg,
        ...(extra || {}),
      })}\n`,
    );
    return;
  }
  writeRecord(level, tag, msg, extraLines({ tag, ...(extra || {}) }, level), Date.now(), extra?.reqId);
}

export const log = {
  debug: (tag, msg, extra) => emit('debug', tag, msg, extra),
  info: (tag, msg, extra) => emit('info', tag, msg, extra),
  warn: (tag, msg, extra) => emit('warn', tag, msg, extra),
  error: (tag, msg, extra) => emit('error', tag, msg, extra),
};
