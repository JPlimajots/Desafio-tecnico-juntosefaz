import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import Fastify from 'fastify';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import type { Container } from './container.js';
import { registerAuth } from './http/plugins/auth.js';
import { registerErrorHandler } from './http/plugins/error-handler.js';
import { authRoutes } from './http/routes/auth.js';
import { catalogRoutes } from './http/routes/catalog.js';
import { healthRoutes } from './http/routes/health.js';
import { orderRoutes } from './http/routes/orders.js';

/**
 * Monta a aplicação Fastify recebendo as dependências prontas (composition root em server.ts).
 * Os testes de integração usam esta mesma função com dependências de teste.
 */
export async function buildApp(container: Container) {
  const { env } = container;

  const app = Fastify({
    trustProxy: env.TRUST_PROXY,
    logger:
      env.NODE_ENV === 'test'
        ? false
        : {
            level: env.LOG_LEVEL,
            redact: ['req.headers.authorization', 'req.headers.cookie', '*.password', '*.document'],
            ...(env.NODE_ENV === 'development' && { transport: { target: 'pino-pretty' } }),
          },
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandler(app);

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
    credentials: true,
  });
  await app.register(cookie);
  await registerAuth(app, env);
  // Nos testes automatizados o limite fica desligado: eles fazem dezenas de cadastros por minuto.
  if (env.NODE_ENV !== 'test') {
    await app.register(rateLimit, { max: 100, timeWindow: '1 minute' });
  }

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Loja de Instrumentos — API',
        description: 'API da loja de instrumentos musicais com pagamento PIX via Juntos Se Faz.',
        version: '0.1.0',
      },
    },
    transform: jsonSchemaTransform,
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  await app.register(healthRoutes(container), { prefix: '/api/v1' });
  await app.register(catalogRoutes(container), { prefix: '/api/v1' });
  await app.register(authRoutes(container), { prefix: '/api/v1' });
  await app.register(orderRoutes(container), { prefix: '/api/v1' });

  return app;
}
