import Fastify, { LogController } from 'fastify';
import cors from '@fastify/cors';
import { config } from './config.js';
import { createFastifyLoggerOptions, isJsonLogs } from './logger.js';
import { registerSwagger } from './plugins/swagger.js';
import { urlRoutes } from './routes/urls.js';
import { redirectRoutes } from './routes/redirect.js';

function registerHttpLogger(app) {
  if (isJsonLogs()) return;

  app.addHook('onResponse', (request, reply, done) => {
    if (request.url === '/favicon.ico') {
      done();
      return;
    }

    const status = reply.statusCode;
    const ms = Number((reply.elapsedTime ?? 0).toFixed(1));
    const msg = `${request.method} ${request.url}  →  ${status}  ${ms}ms`;
    const payload = { tag: 'http', method: request.method, url: request.url, status, ms };
    if (request.routeError?.message) {
      payload.error = request.routeError.message;
    }

    if (status >= 500) request.log.error(payload, msg);
    else if (status >= 400) request.log.warn(payload, msg);
    else request.log.info(payload, msg);

    done();
  });
}

export async function buildApp() {
  const app = Fastify({
    logger: createFastifyLoggerOptions(),
    logController: new LogController({
      disableRequestLogging: isJsonLogs()
        ? (request) => request.url === '/favicon.ico'
        : true,
    }),
    trustProxy: true,
  });

  await app.register(cors, {
    origin: config.corsOrigin,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  });

  // DELETE/GET from browsers may send content-type: application/json with no body.
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (request, body, done) => {
    if (!body) {
      done(null, undefined);
      return;
    }
    try {
      done(null, JSON.parse(body));
    } catch {
      const err = new Error('Invalid JSON body');
      err.statusCode = 400;
      done(err, undefined);
    }
  });

  await registerSwagger(app);

  app.get(
    '/health',
    {
      schema: {
        tags: ['system'],
        summary: 'Health check',
        response: {
          200: {
            type: 'object',
            properties: {
              ok: { type: 'boolean' },
            },
          },
        },
      },
    },
    async () => ({ ok: true }),
  );

  await app.register(urlRoutes);
  await app.register(redirectRoutes);

  registerHttpLogger(app);

  app.setErrorHandler((err, request, reply) => {
    const status = err.statusCode || 500;
    request.routeError = err;
    try {
      if (status >= 500) {
        request.log.error({ tag: 'http', err }, err.message || 'Internal error');
      }
    } catch {
      // logging must not mask the original error
    }
    reply.code(status).send({ error: err.message || 'Internal error' });
  });

  return app;
}
