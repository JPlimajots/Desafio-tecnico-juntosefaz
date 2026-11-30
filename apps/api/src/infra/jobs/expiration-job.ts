import type { FastifyBaseLogger } from 'fastify';
import type { ExpireOverduePayments } from '../../application/use-cases/payments/expire-overdue-payments.js';

/**
 * Roda o caso de uso de expiração em intervalo fixo. Se uma rodada ainda não terminou,
 * a próxima é pulada. Com várias instâncias da API, todas podem rodar o job sem risco:
 * o lock da linha do pagamento e a máquina de estados impedem expirar duas vezes.
 */
export function startExpirationJob(options: {
  useCase: ExpireOverduePayments;
  intervalMs: number;
  logger: FastifyBaseLogger;
}) {
  let running = false;

  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const { expired } = await options.useCase.execute();
      if (expired > 0) options.logger.info({ expired }, 'PIX vencidos marcados como expirados');
    } catch (error) {
      options.logger.error({ err: error }, 'Falha no job de expiração de PIX');
    } finally {
      running = false;
    }
  }, options.intervalMs);

  // unref: o timer não impede o processo de encerrar.
  timer.unref();
  return () => clearInterval(timer);
}
