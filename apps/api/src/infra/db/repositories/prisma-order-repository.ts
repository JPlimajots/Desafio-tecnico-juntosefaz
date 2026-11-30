import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  NewOrder,
  OrderDetails,
  OrderRepository,
} from '../../../application/ports/order-repository.js';
import { InsufficientStockError } from '../../../domain/errors.js';

const orderInclude = {
  items: { orderBy: { productName: 'asc' } },
  payment: true,
} satisfies Prisma.OrderInclude;

type OrderRecord = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

/** Traduz o formato do banco (colunas achatadas) para o formato da aplicação. */
function toOrderDetails(record: OrderRecord): OrderDetails {
  const { payment } = record;
  return {
    id: record.id,
    userId: record.userId,
    status: record.status,
    subtotalCents: record.subtotalCents,
    shippingCents: record.shippingCents,
    totalCents: record.totalCents,
    createdAt: record.createdAt,
    shipping: {
      zipCode: record.shippingZipCode,
      street: record.shippingStreet,
      number: record.shippingNumber,
      complement: record.shippingComplement,
      district: record.shippingDistrict,
      city: record.shippingCity,
      state: record.shippingState,
    },
    buyer: {
      name: record.buyerName,
      email: record.buyerEmail,
      phone: record.buyerPhone,
      documentLast4: record.buyerDocumentLast4,
    },
    items: record.items.map((item) => ({
      productId: item.productId,
      productName: item.productName,
      unitPriceCents: item.unitPriceCents,
      quantity: item.quantity,
    })),
    payment: payment && {
      id: payment.id,
      status: payment.status,
      gateway: payment.gateway,
      gatewayPaymentId: payment.gatewayPaymentId,
      amountCents: payment.amountCents,
      pixCode: payment.pixCode,
      failureReason: payment.failureReason,
      expiresAt: payment.expiresAt,
      paidAt: payment.paidAt,
    },
  };
}

export class PrismaOrderRepository implements OrderRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createWithStockReservation(order: NewOrder) {
    const record = await this.prisma.$transaction(async (tx) => {
      // Ordenar por id faz duas compras simultâneas travarem os produtos na mesma ordem,
      // o que evita deadlock no banco.
      const items = [...order.items].sort((a, b) => a.productId.localeCompare(b.productId));

      for (const item of items) {
        // Reserva atômica: o UPDATE só acontece se ainda houver estoque. Se duas pessoas
        // comprarem a última unidade ao mesmo tempo, o banco trava a linha e só uma passa.
        const { count } = await tx.product.updateMany({
          where: { id: item.productId, active: true, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });
        if (count === 0) throw new InsufficientStockError(item);
      }

      return tx.order.create({
        data: {
          userId: order.userId,
          idempotencyKey: order.idempotencyKey,
          subtotalCents: order.totals.subtotalCents,
          shippingCents: order.totals.shippingCents,
          totalCents: order.totals.totalCents,
          shippingZipCode: order.shipping.zipCode,
          shippingStreet: order.shipping.street,
          shippingNumber: order.shipping.number,
          shippingComplement: order.shipping.complement ?? null,
          shippingDistrict: order.shipping.district,
          shippingCity: order.shipping.city,
          shippingState: order.shipping.state,
          buyerName: order.buyer.name,
          buyerEmail: order.buyer.email,
          buyerPhone: order.buyer.phone,
          buyerDocumentLast4: order.buyer.documentLast4,
          items: { create: order.items },
          payment: {
            create: {
              gateway: order.payment.gateway,
              amountCents: order.totals.totalCents,
              expiresAt: order.payment.expiresAt,
            },
          },
        },
        include: orderInclude,
      });
    });

    return toOrderDetails(record);
  }

  async findById(orderId: string) {
    const record = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: orderInclude,
    });
    return record && toOrderDetails(record);
  }

  async findByIdempotencyKey(userId: string, idempotencyKey: string) {
    const record = await this.prisma.order.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
      include: orderInclude,
    });
    return record && toOrderDetails(record);
  }

  async listByUser(userId: string) {
    const records = await this.prisma.order.findMany({
      where: { userId },
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return records.map(toOrderDetails);
  }
}
