import type { OrderTotals } from '../../domain/order-pricing.js';
import type { PaymentStatus } from '../../domain/payment-status.js';
import type { PaymentGatewayName } from './payment-gateway.js';

/** O pedido acompanha o status do pagamento, então os dois usam os mesmos valores. */
export type OrderStatus = PaymentStatus;

export interface ShippingAddress {
  zipCode: string;
  street: string;
  number: string;
  complement?: string | null;
  district: string;
  city: string;
  state: string;
}

export interface BuyerInfo {
  name: string;
  email: string;
  phone: string;
  documentLast4: string;
}

export interface OrderItemDetails {
  productId: string;
  productName: string;
  unitPriceCents: number;
  quantity: number;
}

export interface PaymentDetails {
  id: string;
  status: PaymentStatus;
  gateway: PaymentGatewayName;
  gatewayPaymentId: string | null;
  amountCents: number;
  pixCode: string | null;
  failureReason: string | null;
  expiresAt: Date;
  paidAt: Date | null;
}

export interface OrderDetails extends OrderTotals {
  id: string;
  userId: string;
  status: OrderStatus;
  shipping: ShippingAddress;
  buyer: BuyerInfo;
  items: OrderItemDetails[];
  payment: PaymentDetails | null;
  createdAt: Date;
}

export interface NewOrder {
  userId: string;
  idempotencyKey?: string;
  items: OrderItemDetails[];
  totals: OrderTotals;
  shipping: ShippingAddress;
  buyer: BuyerInfo;
  payment: { gateway: PaymentGatewayName; expiresAt: Date };
}

export interface OrderRepository {
  /**
   * Numa única transação: reserva o estoque de cada item e cria o pedido, os itens e o
   * pagamento PENDING. Se faltar estoque de algum item, nada é gravado
   * (lança InsufficientStockError).
   */
  createWithStockReservation(order: NewOrder): Promise<OrderDetails>;
  findById(orderId: string): Promise<OrderDetails | null>;
  findByIdempotencyKey(userId: string, idempotencyKey: string): Promise<OrderDetails | null>;
  listByUser(userId: string): Promise<OrderDetails[]>;
}
