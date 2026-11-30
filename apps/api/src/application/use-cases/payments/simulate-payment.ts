import { ConflictError, SimulationDisabledError } from '../../../domain/errors.js';
import type { Clock } from '../../ports/clock.js';
import type { OrderRepository } from '../../ports/order-repository.js';
import type { PaymentGateway, SimulationAction } from '../../ports/payment-gateway.js';
import type { PaymentRepository } from '../../ports/payment-repository.js';
import { expireIfOverdue, findOwnOrder } from '../orders/order-access.js';

/**
 * O PIX do sandbox não é pagável de verdade. Esta ação pede ao gateway para aprovar,
 * recusar, expirar ou cancelar o pagamento, e aplica o status que o GATEWAY devolver.
 * Só funciona com PAYMENT_SIMULATION_ENABLED=true.
 */
export class SimulatePayment {
  constructor(
    private readonly deps: {
      orders: OrderRepository;
      payments: PaymentRepository;
      gateway: PaymentGateway;
      clock: Clock;
      enabled: boolean;
    },
  ) {}

  async execute(input: { orderId: string; userId: string; action: SimulationAction }) {
    const { orders, payments, gateway, clock } = this.deps;
    if (!this.deps.enabled) throw new SimulationDisabledError();

    const order = await expireIfOverdue(
      await findOwnOrder(orders, input.orderId, input.userId),
      this.deps,
    );
    const payment = order.payment;
    if (!payment?.gatewayPaymentId || payment.status !== 'PENDING') {
      throw new ConflictError('Este pagamento não está mais pendente', {
        status: payment?.status ?? null,
      });
    }

    const result = await gateway.simulate(payment.gatewayPaymentId, input.action);
    await payments.applyStatusChange({
      paymentId: payment.id,
      to: result.status,
      source: 'SIMULATION',
      at: clock.now(),
      gatewayStatus: result.gatewayStatus,
      raw: result.raw,
    });

    return (await orders.findById(order.id)) ?? order;
  }
}
