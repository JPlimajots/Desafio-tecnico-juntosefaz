/**
 * Regras do carrinho como funções puras (sem React): fáceis de testar e de entender.
 * Os valores aqui são uma ESTIMATIVA para a tela. O valor oficial do pedido é sempre
 * calculado pela API com os preços do banco.
 */
export const MAX_QUANTITY_PER_ITEM = 5;
export const SHIPPING_FEE_CENTS = 4_990;
export const FREE_SHIPPING_MIN_SUBTOTAL_CENTS = 150_000;

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  brand: string;
  categorySlug: string;
  priceCents: number;
  stock: number;
  quantity: number;
}

export type CartProduct = Omit<CartItem, 'quantity'>;

/** Quantidade máxima que o cliente pode escolher: o limite da loja ou o estoque. */
export function maxQuantity(product: Pick<CartItem, 'stock'>): number {
  return Math.max(0, Math.min(MAX_QUANTITY_PER_ITEM, product.stock));
}

export function addToCart(items: CartItem[], product: CartProduct, quantity = 1): CartItem[] {
  const current = items.find((item) => item.productId === product.productId)?.quantity ?? 0;
  const next = Math.min(current + quantity, maxQuantity(product));
  if (next <= 0) return items;

  if (current > 0) {
    return items.map((item) =>
      item.productId === product.productId ? { ...product, quantity: next } : item,
    );
  }
  return [...items, { ...product, quantity: next }];
}

export function updateQuantity(items: CartItem[], productId: string, quantity: number): CartItem[] {
  if (quantity <= 0) return removeFromCart(items, productId);
  return items.map((item) =>
    item.productId === productId
      ? { ...item, quantity: Math.min(quantity, maxQuantity(item)) }
      : item,
  );
}

export function removeFromCart(items: CartItem[], productId: string): CartItem[] {
  return items.filter((item) => item.productId !== productId);
}

export function cartSummary(items: CartItem[]) {
  const itemCount = items.reduce((total, item) => total + item.quantity, 0);
  const subtotalCents = items.reduce((total, item) => total + item.priceCents * item.quantity, 0);
  const shippingCents =
    itemCount === 0 || subtotalCents >= FREE_SHIPPING_MIN_SUBTOTAL_CENTS ? 0 : SHIPPING_FEE_CENTS;
  return {
    itemCount,
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents + shippingCents,
    /** Quanto falta para o frete grátis (0 quando já ganhou). */
    missingForFreeShippingCents: Math.max(0, FREE_SHIPPING_MIN_SUBTOTAL_CENTS - subtotalCents),
  };
}
