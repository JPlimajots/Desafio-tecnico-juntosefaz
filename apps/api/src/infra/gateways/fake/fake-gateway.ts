import { randomUUID } from 'node:crypto';
import type {
  CreatePixPaymentInput,
  CreatePixPaymentResult,
  GatewayStatusResult,
  PaymentGateway,
  SimulationAction,
} from '../../../application/ports/payment-gateway.js';
import { PaymentGatewayError } from '../../../application/errors.js';
import type { PaymentStatus } from '../../../domain/payment-status.js';

const statusByAction: Record<SimulationAction, PaymentStatus> = {
  approve: 'PAID',
  decline: 'FAILED',
  expire: 'EXPIRED',
  cancel: 'CANCELED',
};

/**
 * Gateway em memória. Usado nos testes automatizados (sem rede) e para rodar a loja
 * offline com PAYMENT_GATEWAY=fake. Implementa a mesma porta que a Juntos Se Faz.
 */
export class FakeGateway implements PaymentGateway {
  readonly name = 'FAKE' as const;
  private readonly payments = new Map<string, PaymentStatus>();
  private nextFailure: PaymentGatewayError | null = null;

  /** Faz a próxima chamada falhar com o erro informado (útil para testar cenários de erro). */
  failNextCall(error = new PaymentGatewayError('Gateway de pagamento indisponível', true)) {
    this.nextFailure = error;
  }

  async createPixPayment(input: CreatePixPaymentInput): Promise<CreatePixPaymentResult> {
    this.throwIfFailureScheduled();
    const gatewayPaymentId = `fake_${randomUUID()}`;
    this.payments.set(gatewayPaymentId, 'PENDING');
    return {
      gatewayPaymentId,
      status: 'PENDING',
      pixCode: `FAKE-PIX-${input.reference}-${input.amountCents}`,
      raw: { id: gatewayPaymentId, status: 'pending', simulated: true },
    };
  }

  async simulate(gatewayPaymentId: string, action: SimulationAction): Promise<GatewayStatusResult> {
    this.throwIfFailureScheduled();
    if (!this.payments.has(gatewayPaymentId)) {
      throw new PaymentGatewayError('Pagamento não encontrado no gateway', false, {
        httpStatus: 404,
      });
    }
    const status = statusByAction[action];
    this.payments.set(gatewayPaymentId, status);
    return {
      status,
      gatewayStatus: action,
      raw: { id: gatewayPaymentId, action, simulated: true },
    };
  }

  private throwIfFailureScheduled() {
    if (this.nextFailure) {
      const error = this.nextFailure;
      this.nextFailure = null;
      throw error;
    }
  }
}
