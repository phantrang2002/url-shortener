import Fastify from 'fastify';
import { registerSwagger } from './plugins/swagger.js';
import { urlRoutes } from './routes/urls.js';
import { redirectRoutes } from './routes/redirect.js';

export async function buildApp() {
  const app = Fastify({
    logger: true,
    trustProxy: true,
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
