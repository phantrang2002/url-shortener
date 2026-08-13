import { config } from './config.js';
import { buildApp } from './app.js';
import { connectRedis, closeRedis } from './cache/redis.js';
import { closePool, getPool } from './db/pool.js';
import { log } from './logger.js';
import { startClickFlusher } from './workers/clickFlusher.js';

async function main() {
  await connectRedis();

  const pool = getPool();
  await pool.query('SELECT 1');
  log.info('mysql', 'pool ready', {
    host: `${config.mysql.host}:${config.mysql.port}`,
    database: config.mysql.database,
  });

  const app = await buildApp();
  const stopFlusher = startClickFlusher();
  log.info('flusher', `started (every ${config.clickFlushIntervalMs}ms)`);

  const shutdown = async (signal) => {
    app.log.info({ tag: 'app', signal }, 'shutting down');
    stopFlusher();
    await app.close();
    await closePool();
    await closeRedis();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({
    port: config.port,
    host: config.host,
    listenTextResolver: (address) => `listening ${address}`,
  });
  app.log.info({ tag: 'app' }, `public URL ${config.baseUrl}`);
}

main().catch((err) => {
  log.error('app', err.message || 'failed to start', { err });
  process.exit(1);
});
