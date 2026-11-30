import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  addToCart,
  cartSummary,
  removeFromCart,
  updateQuantity,
  type CartItem,
  type CartProduct,
} from './cart';

const STORAGE_KEY = 'acorde:cart';

function loadCart(): CartItem[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? (JSON.parse(saved) as CartItem[]) : [];
  } catch {
    // localStorage pode estar bloqueado (aba anônima) ou com dado corrompido.
    return [];
  }
}

function useCartState() {
  const [items, setItems] = useState<CartItem[]>(loadCart);

  // O carrinho sobrevive a um F5: salvamos no navegador a cada mudança.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Sem localStorage o carrinho só vive até fechar a aba. Não é motivo para quebrar.
    }
  }, [items]);

  return useMemo(
    () => ({
      items,
      summary: cartSummary(items),
      add: (product: CartProduct, quantity = 1) =>
        setItems((current) => addToCart(current, product, quantity)),
      update: (productId: string, quantity: number) =>
        setItems((current) => updateQuantity(current, productId, quantity)),
      remove: (productId: string) => setItems((current) => removeFromCart(current, productId)),
      clear: () => setItems([]),
    }),
    [items],
  );
}

type CartContextValue = ReturnType<typeof useCartState>;

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const cart = useCartState();
  return <CartContext.Provider value={cart}>{children}</CartContext.Provider>;
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error('useCart precisa estar dentro de <CartProvider>');
  return cart;
}
