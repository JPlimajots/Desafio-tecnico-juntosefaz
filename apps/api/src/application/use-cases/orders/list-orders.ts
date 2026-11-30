import type { OrderRepository } from '../../ports/order-repository.js';

/** Histórico de pedidos do usuário, do mais recente para o mais antigo. */
export class ListOrders {
  constructor(private readonly orders: OrderRepository) {}

  execute(userId: string) {
    return this.orders.listByUser(userId);
  }
}
