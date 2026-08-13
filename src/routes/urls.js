import { createUrl, deactivateUrl, getUrlWithStats } from '../services/urlService.js';

const errorResponse = {
  type: 'object',
  properties: {
    error: { type: 'string' },
  },
};

const codeParam = {
  type: 'object',
  required: ['code'],
  properties: {
    code: {
      type: 'string',
      pattern: '^[0-9A-Za-z]+$',
      maxLength: 16,
      description: 'Base62 short code',
      examples: ['3kY8zPq1Ab'],
    },
  },
};

/**
 * @param {import('fastify').FastifyInstance} app
 */
export async function urlRoutes(app) {
  app.post(
    '/api/urls',
    {
      schema: {
        tags: ['urls'],
        summary: 'Create a short URL',
        description: 'Generates a Snowflake ID, encodes to Base62, stores in MySQL, write-through to Redis.',
        body: { $ref: 'CreateUrlRequest#' },
        response: {
          201: { $ref: 'CreateUrlResponse#' },
          400: errorResponse,
          500: errorResponse,
        },
      },
    },
    async (request, reply) => {
      try {
        const result = await createUrl(request.body || {});
        return reply.code(201).send(result);
      } catch (err) {
        const status = err.statusCode || 500;
        return reply.code(status).send({ error: err.message || 'Internal error' });
      }
    },
  );

  app.get(
    '/api/urls/:code',
    {
      schema: {
        tags: ['urls'],
        summary: 'Get URL metadata',
        params: codeParam,
        response: {
          200: { $ref: 'UrlMeta#' },
          404: errorResponse,
        },
      },
    },
    async (request, reply) => {
      const { code } = request.params;
      const meta = await getUrlWithStats(code);
      if (!meta) {
        return reply.code(404).send({ error: 'Not found' });
      }
      return reply.send(meta);
    },
  );

  app.delete(
    '/api/urls/:code',
    {
      schema: {
        tags: ['urls'],
        summary: 'Soft-delete a short URL',
        description: 'Sets is_active=0 and invalidates Redis/L1 cache.',
        params: codeParam,
        response: {
          200: { $ref: 'DeactivateResponse#' },
          404: errorResponse,
          500: errorResponse,
        },
      },
    },
    async (request, reply) => {
      try {
        const result = await deactivateUrl(request.params.code);
        return reply.send(result);
      } catch (err) {
        const status = err.statusCode || 500;
        return reply.code(status).send({ error: err.message || 'Internal error' });
      }
    },
  );
}
