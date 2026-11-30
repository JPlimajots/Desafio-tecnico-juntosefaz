import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  PaymentRepository,
  StatusChange,
} from '../../../application/ports/payment-repository.js';
import { NotFoundError } from '../../../domain/errors.js';
import {
  decideTransition,
  releasesStock,
  type PaymentStatus,
} from '../../../domain/payment-status.js';
import { toJson } from '../json.js';

export class PrismaPaymentRepository implements PaymentRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async attachGatewayData(
    paymentId: string,
    data: { gatewayPaymentId: string; pixCode: string; gatewayStatus: string; raw: unknown },
  ) {
    await this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        gatewayPaymentId: data.gatewayPaymentId,
        pixCode: data.pixCode,
        events: {
          create: {
            source: 'CREATE',
            gatewayStatus: data.gatewayStatus,
            toStatus: 'PENDING',
            applied: true,
            rawPayload: toJson(data.raw),
          },
        },
      },
    });
  }

  applyStatusChange(change: StatusChange) {
    return this.prisma.$transaction(async (tx) => {
      // FOR UPDATE trava a linha do pagamento até o fim da transação: se a simulação e o
      // job de expiração chegarem juntos, um espera o outro e a máquina de estados decide.
      const [current] = await tx.$queryRaw<Array<{ status: PaymentStatus; order_id: string }>>`
        SELECT status, order_id FROM payments WHERE id = ${change.paymentId}::uuid FOR UPDATE`;
      if (!current) throw new NotFoundError('Pagamento');

      // A regra de quais mudanças valem é do domínio; aqui só garantimos a atomicidade.
      const decision = decideTransition(current.status, change.to);

      if (decision.kind === 'apply') {
        await tx.payment.update({
          where: { id: change.paymentId },
          data: {
            status: change.to,
            ...(change.to === 'PAID' && { paidAt: change.at }),
            ...(change.failureReason && { failureReason: change.failureReason }),
          },
        });
        await tx.order.update({ where: { id: current.order_id }, data: { status: change.to } });

        if (releasesStock(change.to)) {
          await this.releaseStock(tx, current.order_id, change.at);
        }
      }

      await tx.paymentEvent.create({
        data: {
          paymentId: change.paymentId,
          source: change.source,
          gatewayStatus: change.gatewayStatus,
          fromStatus: current.status,
          toStatus: change.to,
          applied: decision.kind === 'apply',
          rawPayload: toJson(change.raw),
        },
      });

      return decision;
    });
  }

  async findExpiredPendingIds(now: Date, limit: number) {
    const payments = await this.prisma.payment.findMany({
      where: { status: 'PENDING', expiresAt: { lte: now } },
      select: { id: true },
      orderBy: { expiresAt: 'asc' },
      take: limit,
    });
    return payments.map((payment) => payment.id);
  }

  /** Devolve o estoque do pedido. stockReleasedAt garante que isso aconteça uma única vez. */
  private async releaseStock(tx: Prisma.TransactionClient, orderId: string, at: Date) {
    const { count } = await tx.order.updateMany({
      where: { id: orderId, stockReleasedAt: null },
      data: { stockReleasedAt: at },
    });
    if (count === 0) return;

    const items = await tx.orderItem.findMany({
      where: { orderId },
      orderBy: { productId: 'asc' },
    });
    for (const item of items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }
  }
}
