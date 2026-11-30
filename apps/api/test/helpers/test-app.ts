import type { Clock } from '../../src/application/ports/clock.js';
import type { PaymentGateway } from '../../src/application/ports/payment-gateway.js';
import { buildApp } from '../../src/app.js';
import { createContainer } from '../../src/container.js';
import { loadEnv } from '../../src/infra/config/env.js';
import { createPrismaClient } from '../../src/infra/db/prisma.js';
import { FakeGateway } from '../../src/infra/gateways/fake/fake-gateway.js';
import { TEST_DATABASE_URL } from './test-database.js';

export const testEnv = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: TEST_DATABASE_URL,
  JWT_SECRET: 'segredo-de-teste-com-pelo-menos-32-caracteres',
  PAYMENT_GATEWAY: 'fake',
  PAYMENT_SIMULATION_ENABLED: 'true',
  PIX_EXPIRATION_MINUTES: '30',
});

export const prisma = createPrismaClient(TEST_DATABASE_URL);

export interface TestAppOptions {
  gateway?: PaymentGateway;
  clock?: Clock;
  checkDatabase?: () => Promise<boolean>;
}

/** Sobe a aplicação completa contra o banco de teste. Permite trocar peças do container. */
export async function buildTestApp({
  gateway = new FakeGateway(),
  clock,
  checkDatabase,
}: TestAppOptions = {}) {
  const container = createContainer({ env: testEnv, prisma, gateway, clock });
  return buildApp(checkDatabase ? { ...container, checkDatabase } : container);
}

/** Apaga todos os dados entre os testes, para um teste não interferir no outro. */
export async function resetDatabase() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE payment_events, payments, order_items, orders, products, categories, users CASCADE',
  );
}
