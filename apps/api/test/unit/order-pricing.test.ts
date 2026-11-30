import { describe, expect, it } from 'vitest';
import { calculateOrderTotals } from '../../src/domain/order-pricing.js';

describe('calculateOrderTotals', () => {
  it('soma os itens e cobra frete abaixo de R$ 1.500', () => {
    expect(
      calculateOrderTotals([
        { unitPriceCents: 10_000, quantity: 2 },
        { unitPriceCents: 5_000, quantity: 1 },
      ]),
    ).toEqual({ subtotalCents: 25_000, shippingCents: 4_990, totalCents: 29_990 });
  });

  it('dá frete grátis a partir de R$ 1.500 exatos', () => {
    expect(calculateOrderTotals([{ unitPriceCents: 150_000, quantity: 1 }])).toEqual({
      subtotalCents: 150_000,
      shippingCents: 0,
      totalCents: 150_000,
    });
  });

  it('cobra frete um centavo abaixo do limite', () => {
    expect(calculateOrderTotals([{ unitPriceCents: 149_999, quantity: 1 }]).shippingCents).toBe(
      4_990,
    );
  });

  it('recusa carrinho vazio, quantidade inválida e mais de 5 unidades', () => {
    expect(() => calculateOrderTotals([])).toThrow(RangeError);
    expect(() => calculateOrderTotals([{ unitPriceCents: 100, quantity: 0 }])).toThrow(RangeError);
    expect(() => calculateOrderTotals([{ unitPriceCents: 100, quantity: 1.5 }])).toThrow(
      RangeError,
    );
    expect(() => calculateOrderTotals([{ unitPriceCents: 100, quantity: 6 }])).toThrow(RangeError);
  });
});
