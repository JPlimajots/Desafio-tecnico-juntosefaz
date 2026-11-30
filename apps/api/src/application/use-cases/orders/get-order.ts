import type { Clock } from '../../ports/clock.js';
import type { OrderRepository } from '../../ports/order-repository.js';
import type { PaymentRepository } from '../../ports/payment-repository.js';
import { expireIfOverdue, findOwnOrder } from './order-access.js';

/** Detalhe do pedido. O front consulta esta rota a cada poucos segundos (polling). */
export class GetOrder {
  constructor(
    private readonly deps: { orders: OrderRepository; payments: PaymentRepository; clock: Clock },
  ) {}

  async execute(input: { orderId: string; userId: string }) {
    const order = await findOwnOrder(this.deps.orders, input.orderId, input.userId);
    return expireIfOverdue(order, this.deps);
  }
}
