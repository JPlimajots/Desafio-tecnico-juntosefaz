import type { PaymentStatus } from '../../../domain/payment-status.js';

/**
 * Tradução dos status da Juntos Se Faz para os nossos. O resto do sistema nunca vê
 * os valores do gateway, só os do domínio. Note a grafia "cancelled" (com dois L)
 * usada por eles.
 */
const statusMap: Record<string, PaymentStatus> = {
  pending: 'PENDING',
  approved: 'PAID',
  confirmed: 'PAID',
  captured: 'PAID',
  declined: 'FAILED',
  failed: 'FAILED',
  cancelled: 'CANCELED',
  canceled: 'CANCELED',
  expired: 'EXPIRED',
  refunded: 'REFUNDED',
};

/** Retorna null para status desconhecido, para quem chama decidir o que fazer. */
export function mapJuntosSeFazStatus(status: string): PaymentStatus | null {
  return statusMap[status.trim().toLowerCase()] ?? null;
}
