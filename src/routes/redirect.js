import { resolveUrl } from '../services/urlService.js';

const RESERVED = new Set(['api', 'health', 'docs', 'documentation', 'swagger']);

/**
 * @param {import('fastify').FastifyInstance} app
 */
export async function redirectRoutes(app) {
  app.get(
    '/:code',
    {
      schema: {
        tags: ['redirect'],
        summary: 'Redirect to the long URL',
        description: 'Returns HTTP 302 on success. Prefer testing create/metadata/delete in Swagger; open the shortUrl in a browser for redirects.',
        params: {
          type: 'object',
          required: ['code'],
          properties: {
            code: {
              type: 'string',
              pattern: '^[0-9A-Za-z]+$',
              maxLength: 16,
              description: 'Base62 short code',
            },
          },
        },
        response: {
          302: {
            type: 'null',
            description: 'Redirect to long URL (Location header)',
          },
          404: {
            type: 'object',
            properties: { error: { type: 'string' } },
          },
          410: {
            type: 'object',
            properties: { error: { type: 'string' } },
          },
        },
      },
    },
    async (request, reply) => {
      const { code } = request.params;

      if (RESERVED.has(code)) {
        return reply.code(404).send({ error: 'Not found' });
      }

      const result = await resolveUrl(code);
      if (result.status === 'not_found') {
        return reply.code(404).send({ error: 'Not found' });
      }
      if (result.status === 'gone') {
        return reply.code(410).send({ error: 'Gone' });
      }

      return reply.redirect(result.payload.longUrl, 302);
    },
  );
}
