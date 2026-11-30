import type { PaymentStatus, TransitionDecision } from '../../domain/payment-status.js';

export type PaymentEventSource = 'CREATE' | 'SIMULATION' | 'SYNC' | 'WEBHOOK' | 'EXPIRATION_JOB';

export interface StatusChange {
  paymentId: string;
  to: PaymentStatus;
  source: PaymentEventSource;
  at: Date;
  gatewayStatus?: string;
  failureReason?: string;
  raw?: unknown;
}

export interface PaymentRepository {
  /** Guarda o id e o código PIX devolvidos pelo gateway e registra o evento de criação. */
  attachGatewayData(
    paymentId: string,
    data: { gatewayPaymentId: string; pixCode: string; gatewayStatus: string; raw: unknown },
  ): Promise<void>;

  /**
   * Aplica uma mudança de status de forma atômica, seguindo a máquina de estados do domínio.
   * Atualiza o pedido junto, devolve o estoque quando o pagamento não vai mais acontecer e
   * registra um PaymentEvent, mesmo quando a mudança é ignorada ou rejeitada.
   */
  applyStatusChange(change: StatusChange): Promise<TransitionDecision>;

  /** Pagamentos ainda PENDING cujo PIX já venceu. */
  findExpiredPendingIds(now: Date, limit: number): Promise<string[]>;
}
