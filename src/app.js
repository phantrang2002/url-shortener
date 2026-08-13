import Fastify from 'fastify';
import cors from '@fastify/cors';
import { config } from './config.js';
import { registerSwagger } from './plugins/swagger.js';
import { urlRoutes } from './routes/urls.js';
import { redirectRoutes } from './routes/redirect.js';

export async function buildApp() {
  const app = Fastify({
    logger: true,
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

  app.setErrorHandler((err, _request, reply) => {
    const status = err.statusCode || 500;
    reply.code(status).send({ error: err.message || 'Internal error' });
  });

  return app;
}
