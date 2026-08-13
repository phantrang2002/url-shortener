import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { config } from '../config.js';

const sharedSchemas = [
  {
    $id: 'Error',
    type: 'object',
    properties: {
      error: { type: 'string' },
    },
    required: ['error'],
  },
  {
    $id: 'CreateUrlRequest',
    type: 'object',
    required: ['url'],
    properties: {
      url: {
        type: 'string',
        format: 'uri',
        maxLength: 2048,
        examples: ['https://example.com/very/long/path'],
        description: 'Long URL (http/https only; localhost blocked)',
      },
      expiresAt: {
        type: 'string',
        format: 'date-time',
        nullable: true,
        examples: ['2027-01-01T00:00:00.000Z'],
        description: 'Optional expiry (ISO-8601)',
      },
    },
  },
  {
    $id: 'CreateUrlResponse',
    type: 'object',
    properties: {
      id: { type: 'string', examples: ['123456789012345678'] },
      code: { type: 'string', examples: ['3kY8zPq1Ab'] },
      shortUrl: { type: 'string', examples: ['http://localhost:3000/3kY8zPq1Ab'] },
      longUrl: { type: 'string', examples: ['https://example.com/very/long/path'] },
      expiresAt: { type: 'string', format: 'date-time', nullable: true },
    },
  },
  {
    $id: 'UrlMeta',
    type: 'object',
    properties: {
      id: { type: 'string' },
      code: { type: 'string' },
      shortUrl: { type: 'string' },
      longUrl: { type: 'string' },
      expiresAt: { type: 'string', format: 'date-time', nullable: true },
      isActive: { type: 'boolean' },
      clickCount: { type: 'integer' },
      createdAt: { type: 'string', format: 'date-time', nullable: true },
    },
  },
  {
    $id: 'DeactivateResponse',
    type: 'object',
    properties: {
      code: { type: 'string' },
      isActive: { type: 'boolean', examples: [false] },
    },
  },
];

/**
 * OpenAPI + Swagger UI at /docs
 * @param {import('fastify').FastifyInstance} app
 */
export async function registerSwagger(app) {
  for (const schema of sharedSchemas) {
    app.addSchema(schema);
  }

  await app.register(swagger, {
    openapi: {
      openapi: '3.0.3',
      info: {
        title: 'URL Shortener API',
        description:
          'Snowflake → Base62 short links with MySQL + Redis caching.\n\n' +
          'API rút gọn URL: tạo link, xem metadata, soft-delete, redirect.',
        version: '1.0.0',
      },
      servers: [{ url: config.baseUrl, description: 'Local' }],
      tags: [
        { name: 'urls', description: 'Short URL management' },
        { name: 'redirect', description: 'Public redirect' },
        { name: 'system', description: 'Health checks' },
      ],
    },
  });

  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: true,
      tryItOutEnabled: true,
    },
    staticCSP: true,
  });
}
