import type { Clock } from '../../ports/clock.js';
import type { PaymentRepository } from '../../ports/payment-repository.js';

/**
 * Varre os PIX vencidos e marca como EXPIRED, devolvendo o estoque reservado.
 * Roda em segundo plano (job) a cada minuto.
 */
export class ExpireOverduePayments {
  constructor(private readonly deps: { payments: PaymentRepository; clock: Clock }) {}

  async execute(limit = 100) {
    const now = this.deps.clock.now();
    const ids = await this.deps.payments.findExpiredPendingIds(now, limit);

    let expired = 0;
    for (const paymentId of ids) {
      const decision = await this.deps.payments.applyStatusChange({
        paymentId,
        to: 'EXPIRED',
        source: 'EXPIRATION_JOB',
        at: now,
      });
      if (decision.kind === 'apply') expired += 1;
    }
    return { expired };
  }
}
