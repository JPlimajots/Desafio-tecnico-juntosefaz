import { isValidCpf, normalizeCpf } from '../../../domain/cpf.js';
import { BusinessRuleError, NotFoundError } from '../../../domain/errors.js';
import { calculateOrderTotals, MAX_QUANTITY_PER_ITEM } from '../../../domain/order-pricing.js';
import { PaymentGatewayError } from '../../errors.js';
import type { Clock } from '../../ports/clock.js';
import type {
  OrderDetails,
  OrderRepository,
  ShippingAddress,
} from '../../ports/order-repository.js';
import type { PaymentGateway } from '../../ports/payment-gateway.js';
import type { PaymentRepository } from '../../ports/payment-repository.js';
import type { ProductRepository } from '../../ports/product-repository.js';

export interface CreateOrderInput {
  userId: string;
  /** Mesmo valor em duas requisições = mesmo pedido (duplo clique, retry de rede). */
  idempotencyKey?: string;
  items: Array<{ productId: string; quantity: number }>;
  shipping: ShippingAddress;
  buyer: { name: string; email: string; phone: string; document: string };
}

export interface CreateOrderDeps {
  orders: OrderRepository;
  payments: PaymentRepository;
  products: ProductRepository;
  gateway: PaymentGateway;
  clock: Clock;
  pixExpirationMinutes: number;
}

/**
 * Checkout: valida o carrinho, calcula o total com os preços do banco (nunca com preços
 * vindos do navegador), reserva o estoque, cria o pedido e gera o PIX no gateway.
 */
export class CreateOrder {
  constructor(private readonly deps: CreateOrderDeps) {}

  async execute(input: CreateOrderInput): Promise<{ order: OrderDetails; replayed: boolean }> {
    const { orders, payments, products, gateway, clock } = this.deps;

    const existing = await this.findReplay(input);
    if (existing) return { order: existing, replayed: true };

    const document = normalizeCpf(input.buyer.document);
    if (!isValidCpf(document)) {
      throw new BusinessRuleError('CPF inválido', [
        { path: 'buyer.document', message: 'CPF inválido' },
      ]);
    }

    // O mesmo produto pode vir em duas linhas do carrinho: somamos antes de validar o limite.
    const quantities = new Map<string, number>();
    for (const item of input.items) {
      quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
    }
    for (const quantity of quantities.values()) {
      if (quantity > MAX_QUANTITY_PER_ITEM) {
        throw new BusinessRuleError(`Máximo de ${MAX_QUANTITY_PER_ITEM} unidades por produto`, [
          { path: 'items', message: `Máximo de ${MAX_QUANTITY_PER_ITEM} unidades por produto` },
        ]);
      }
    }

    const found = await products.findActiveByIds([...quantities.keys()]);
    if (found.length !== quantities.size) throw new NotFoundError('Produto');

    const items = found.map((product) => ({
      productId: product.id,
      productName: product.name,
      unitPriceCents: product.priceCents,
      quantity: quantities.get(product.id) ?? 0,
    }));
    const totals = calculateOrderTotals(items);
    const now = clock.now();

    let order: OrderDetails;
    try {
      order = await orders.createWithStockReservation({
        userId: input.userId,
        idempotencyKey: input.idempotencyKey,
        items,
        totals,
        shipping: input.shipping,
        buyer: {
          name: input.buyer.name,
          email: input.buyer.email,
          phone: input.buyer.phone,
          documentLast4: document.slice(-4),
        },
        payment: {
          gateway: gateway.name,
          expiresAt: new Date(now.getTime() + this.deps.pixExpirationMinutes * 60_000),
        },
      });
    } catch (error) {
      // Duas requisições com a mesma chave ao mesmo tempo: a segunda bate na restrição
      // única do banco. Nesse caso devolvemos o pedido que a primeira criou.
      const replay = await this.findReplay(input);
      if (replay) return { order: replay, replayed: true };
      throw error;
    }

    const payment = order.payment;
    if (!payment) throw new Error('Pedido criado sem pagamento');

    try {
      const pix = await gateway.createPixPayment({
        reference: payment.id,
        amountCents: totals.totalCents,
      });
      await payments.attachGatewayData(payment.id, {
        gatewayPaymentId: pix.gatewayPaymentId,
        pixCode: pix.pixCode,
        gatewayStatus: pix.status,
        raw: pix.raw,
      });
    } catch (error) {
      // Sem PIX não há como pagar: o pagamento vira FAILED e o estoque volta para a prateleira.
      await payments.applyStatusChange({
        paymentId: payment.id,
        to: 'FAILED',
        source: 'CREATE',
        at: clock.now(),
        failureReason: error instanceof PaymentGatewayError ? error.message : 'Erro ao gerar o PIX',
      });
      throw error;
    }

    return { order: (await orders.findById(order.id)) ?? order, replayed: false };
  }

  private async findReplay(input: CreateOrderInput) {
    if (!input.idempotencyKey) return null;
    return this.deps.orders.findByIdempotencyKey(input.userId, input.idempotencyKey);
  }
}
