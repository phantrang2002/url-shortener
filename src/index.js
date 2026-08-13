import { config } from './config.js';
import { buildApp } from './app.js';
import { connectRedis, closeRedis } from './cache/redis.js';
import { closePool, getPool } from './db/pool.js';
import { startClickFlusher } from './workers/clickFlusher.js';

async function main() {
  await connectRedis();

  // Warm MySQL pool
  const pool = getPool();
  await pool.query('SELECT 1');

  const app = await buildApp();
  const stopFlusher = startClickFlusher();

  const shutdown = async (signal) => {
    app.log.info({ signal }, 'shutting down');
    stopFlusher();
    await app.close();
    await closePool();
    await closeRedis();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: config.port, host: config.host });
  app.log.info(`URL shortener listening on ${config.baseUrl}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
