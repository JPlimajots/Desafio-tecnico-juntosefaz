/**
 * Composition root: lê a configuração, cria as dependências concretas e sobe o servidor.
 */
import { buildApp } from './app.js';
import { loadEnv } from './infra/config/env.js';
import { createContainer } from './container.js';
import { createPrismaClient } from './infra/db/prisma.js';
import { startExpirationJob } from './infra/jobs/expiration-job.js';

async function main() {
  const env = loadEnv();
  const prisma = createPrismaClient();

  const container = createContainer({ env, prisma });
  const app = await buildApp(container);

  const stopExpirationJob = startExpirationJob({
    useCase: container.useCases.expireOverduePayments,
    intervalMs: 60_000,
    logger: app.log,
  });

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Encerrando');
    stopExpirationJob();
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ host: env.HOST, port: env.PORT });
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
