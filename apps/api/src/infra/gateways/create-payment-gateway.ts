import type { PaymentGateway } from '../../application/ports/payment-gateway.js';
import type { Env } from '../config/env.js';
import { FakeGateway } from './fake/fake-gateway.js';
import { JuntosSeFazGateway } from './juntosefaz/juntosefaz-gateway.js';

/** Escolhe o adaptador de pagamento a partir da configuração (PAYMENT_GATEWAY). */
export function createPaymentGateway(env: Env): PaymentGateway {
  switch (env.PAYMENT_GATEWAY) {
    case 'fake':
      return new FakeGateway();
    case 'juntosefaz':
      if (!env.JUNTOSEFAZ_TOKEN) {
        // O schema do env já garante isso; a checagem extra deixa o TypeScript satisfeito.
        throw new Error('JUNTOSEFAZ_TOKEN não configurado');
      }
      return new JuntosSeFazGateway({
        baseUrl: env.JUNTOSEFAZ_BASE_URL,
        token: env.JUNTOSEFAZ_TOKEN,
        timeoutMs: env.JUNTOSEFAZ_TIMEOUT_MS,
      });
  }
}
