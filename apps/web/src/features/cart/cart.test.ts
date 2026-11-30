import { describe, expect, it } from 'vitest';
import { addToCart, cartSummary, removeFromCart, updateQuantity, type CartProduct } from './cart';

const violao: CartProduct = {
  productId: 'p1',
  slug: 'violao',
  name: 'Violão',
  brand: 'Aurora',
  categorySlug: 'cordas',
  priceCents: 100_000,
  stock: 3,
};
const palheta: CartProduct = {
  ...violao,
  productId: 'p2',
  slug: 'palheta',
  priceCents: 500,
  stock: 50,
};

describe('carrinho', () => {
  it('adiciona e soma a quantidade do mesmo produto', () => {
    const cart = addToCart(addToCart([], palheta), palheta, 2);
    expect(cart).toHaveLength(1);
    expect(cart[0]?.quantity).toBe(3);
  });

  it('respeita o limite de 5 por produto e o estoque', () => {
    expect(addToCart([], palheta, 9)[0]?.quantity).toBe(5);
    expect(addToCart([], violao, 5)[0]?.quantity).toBe(3);
    expect(updateQuantity(addToCart([], violao), 'p1', 10)[0]?.quantity).toBe(3);
  });

  it('não adiciona produto esgotado', () => {
    expect(addToCart([], { ...violao, stock: 0 })).toEqual([]);
  });

  it('remove com quantidade zero ou pelo botão remover', () => {
    const cart = addToCart([], palheta);
    expect(updateQuantity(cart, 'p2', 0)).toEqual([]);
    expect(removeFromCart(cart, 'p2')).toEqual([]);
  });

  it('calcula frete: R$ 49,90 abaixo de R$ 1.500, grátis a partir disso, zero se vazio', () => {
    expect(cartSummary([])).toMatchObject({ itemCount: 0, shippingCents: 0, totalCents: 0 });

    const small = cartSummary(addToCart([], palheta, 2));
    expect(small).toMatchObject({ subtotalCents: 1_000, shippingCents: 4_990, totalCents: 5_990 });
    expect(small.missingForFreeShippingCents).toBe(149_000);

    const big = cartSummary(addToCart([], violao, 2));
    expect(big).toMatchObject({ subtotalCents: 200_000, shippingCents: 0, totalCents: 200_000 });
  });
});
