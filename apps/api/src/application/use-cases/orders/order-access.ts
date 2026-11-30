import { NotFoundError } from '../../../domain/errors.js';
import type { Clock } from '../../ports/clock.js';
import type { OrderDetails, OrderRepository } from '../../ports/order-repository.js';
import type { PaymentRepository } from '../../ports/payment-repository.js';

/**
 * Busca um pedido garantindo que ele pertence ao usuário. Pedido de outra pessoa responde
 * 404, e não 403, para não revelar que aquele id existe.
 */
export async function findOwnOrder(orders: OrderRepository, orderId: string, userId: string) {
  const order = await orders.findById(orderId);
  if (!order || order.userId !== userId) throw new NotFoundError('Pedido');
  return order;
}

/**
 * Expiração "preguiçosa": se o PIX venceu e o job ainda não passou, expiramos na hora da
 * leitura. Assim o cliente nunca vê como pendente um PIX que não pode mais ser pago.
 */
export async function expireIfOverdue(
  order: OrderDetails,
  deps: { orders: OrderRepository; payments: PaymentRepository; clock: Clock },
): Promise<OrderDetails> {
  const now = deps.clock.now();
  const payment = order.payment;
  if (payment?.status !== 'PENDING' || payment.expiresAt > now) return order;

  await deps.payments.applyStatusChange({
    paymentId: payment.id,
    to: 'EXPIRED',
    source: 'EXPIRATION_JOB',
    at: now,
  });
  return (await deps.orders.findById(order.id)) ?? order;
}
