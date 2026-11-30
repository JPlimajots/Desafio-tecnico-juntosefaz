import { buildApp } from '../../src/app.js';
import { createContainer, type Container } from '../../src/container.js';
import { loadEnv } from '../../src/infra/config/env.js';
import { createPrismaClient } from '../../src/infra/db/prisma.js';
import { TEST_DATABASE_URL } from './test-database.js';

export const testEnv = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: TEST_DATABASE_URL,
  JWT_SECRET: 'segredo-de-teste-com-pelo-menos-32-caracteres',
  PAYMENT_GATEWAY: 'fake',
});

export const prisma = createPrismaClient(TEST_DATABASE_URL);

/** Sobe a aplicação completa contra o banco de teste. Permite trocar peças do container. */
export function buildTestApp(overrides: Partial<Container> = {}) {
  return buildApp({ ...createContainer({ env: testEnv, prisma }), ...overrides });
}

/** Apaga todos os dados entre os testes, para um teste não interferir no outro. */
export async function resetDatabase() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE payment_events, payments, order_items, orders, products, categories, users CASCADE',
  );
}
