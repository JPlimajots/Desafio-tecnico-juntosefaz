import type { PaymentStatus } from '../../domain/payment-status.js';

/**
 * Porta (interface) do gateway de pagamento. Os casos de uso só conhecem este contrato;
 * a Juntos Se Faz e o gateway falso são adaptadores que o implementam. Trocar de gateway,
 * ou ter dois, não muda nenhuma regra de negócio.
 */
export type PaymentGatewayName = 'JUNTOSEFAZ' | 'FAKE';

export type SimulationAction = 'approve' | 'decline' | 'expire' | 'cancel';

export interface CreatePixPaymentInput {
  /** Nosso id do pagamento, enviado ao gateway como referência. */
  reference: string;
  amountCents: number;
}

export interface CreatePixPaymentResult {
  gatewayPaymentId: string;
  status: PaymentStatus;
  pixCode: string;
  /** Resposta original do gateway, guardada na trilha de eventos. */
  raw: unknown;
}

export interface GatewayStatusResult {
  status: PaymentStatus;
  gatewayStatus: string;
  raw: unknown;
}

export interface PaymentGateway {
  readonly name: PaymentGatewayName;
  createPixPayment(input: CreatePixPaymentInput): Promise<CreatePixPaymentResult>;
  /** Só existe em sandbox: força o resultado de um pagamento para demonstrar o fluxo. */
  simulate(gatewayPaymentId: string, action: SimulationAction): Promise<GatewayStatusResult>;
}
