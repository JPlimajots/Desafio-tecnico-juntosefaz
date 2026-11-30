/**
 * Máquina de estados do pagamento. É a única fonte de verdade sobre quais mudanças de
 * status são permitidas, venha a mudança do gateway, de uma simulação ou do job de expiração.
 *
 *   PENDING ──► PAID ──► REFUNDED
 *      ├──────► EXPIRED
 *      ├──────► CANCELED
 *      └──────► FAILED
 */
export const PAYMENT_STATUSES = [
  'PENDING',
  'PAID',
  'EXPIRED',
  'CANCELED',
  'FAILED',
  'REFUNDED',
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

const allowedTransitions: Record<PaymentStatus, readonly PaymentStatus[]> = {
  PENDING: ['PAID', 'EXPIRED', 'CANCELED', 'FAILED'],
  PAID: ['REFUNDED'],
  EXPIRED: [],
  CANCELED: [],
  FAILED: [],
  REFUNDED: [],
};

export type TransitionDecision =
  | { kind: 'apply'; from: PaymentStatus; to: PaymentStatus }
  | { kind: 'noop'; reason: 'SAME_STATUS' }
  | { kind: 'reject'; reason: 'INVALID_TRANSITION'; from: PaymentStatus; to: PaymentStatus };

/**
 * Decide o que fazer quando chega um novo status. Nunca lança erro: um aviso repetido
 * vira "noop" (idempotência) e um aviso fora de ordem, como PENDING depois de PAID, vira
 * "reject". Quem chama registra a decisão na trilha de eventos.
 */
export function decideTransition(from: PaymentStatus, to: PaymentStatus): TransitionDecision {
  if (from === to) return { kind: 'noop', reason: 'SAME_STATUS' };
  if (allowedTransitions[from].includes(to)) return { kind: 'apply', from, to };
  return { kind: 'reject', reason: 'INVALID_TRANSITION', from, to };
}

/** Status que não mudam mais (exceto PAID, que ainda pode virar REFUNDED). */
export function isFinal(status: PaymentStatus): boolean {
  return allowedTransitions[status].length === 0;
}

/** Status em que o estoque reservado pelo pedido deve voltar para a prateleira. */
export function releasesStock(status: PaymentStatus): boolean {
  return status === 'EXPIRED' || status === 'CANCELED' || status === 'FAILED';
}
