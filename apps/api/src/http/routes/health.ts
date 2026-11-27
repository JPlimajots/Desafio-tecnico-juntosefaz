import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';

export interface HealthDeps {
  checkDatabase: () => Promise<boolean>;
}

export const healthRoutes =
  (deps: HealthDeps): FastifyPluginAsyncZod =>
  async (app) => {
    app.get(
      '/health',
      {
        schema: {
          tags: ['health'],
          summary: 'Healthcheck da API e do banco',
          response: {
            200: z.object({ status: z.literal('ok'), database: z.literal('up') }),
            503: z.object({ status: z.literal('degraded'), database: z.literal('down') }),
          },
        },
      },
      async (_request, reply) => {
        const databaseUp = await deps.checkDatabase();
        if (!databaseUp) {
          return reply.status(503).send({ status: 'degraded', database: 'down' });
        }
        return { status: 'ok', database: 'up' } as const;
      },
    );
  };
