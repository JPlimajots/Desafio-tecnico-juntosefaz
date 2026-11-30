import { assertValidCents } from './money.js';

/** Regras comerciais da loja. Ficam no domínio para valerem igual em qualquer canal. */
export const SHIPPING_FEE_CENTS = 4_990;
export const FREE_SHIPPING_MIN_SUBTOTAL_CENTS = 150_000;
export const MAX_QUANTITY_PER_ITEM = 5;

export interface PricedItem {
  unitPriceCents: number;
  quantity: number;
}

export interface OrderTotals {
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
}

/** Frete fixo de R$ 49,90, grátis a partir de R$ 1.500,00 em produtos. */
export function calculateOrderTotals(items: readonly PricedItem[]): OrderTotals {
  if (items.length === 0) {
    throw new RangeError('O pedido precisa ter pelo menos um item');
  }

  let subtotalCents = 0;
  for (const item of items) {
    assertValidCents(item.unitPriceCents);
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new RangeError(`Quantidade inválida: ${item.quantity}`);
    }
    if (item.quantity > MAX_QUANTITY_PER_ITEM) {
      throw new RangeError(`Máximo de ${MAX_QUANTITY_PER_ITEM} unidades por produto`);
    }
    subtotalCents += item.unitPriceCents * item.quantity;
  }

  const shippingCents = subtotalCents >= FREE_SHIPPING_MIN_SUBTOTAL_CENTS ? 0 : SHIPPING_FEE_CENTS;
  return { subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents };
}
