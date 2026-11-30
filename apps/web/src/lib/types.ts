/** Formatos devolvidos pela API (mesmos nomes de campo do backend). */
export interface Category {
  id: string;
  slug: string;
  name: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  description: string;
  priceCents: number;
  stock: number;
  imageUrl: string | null;
  category: Category;
}

export interface ProductPage {
  items: Product[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
}

export type OrderStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELED' | 'FAILED' | 'REFUNDED';

export type SimulationAction = 'approve' | 'decline' | 'expire' | 'cancel';

export interface ShippingAddress {
  zipCode: string;
  street: string;
  number: string;
  complement?: string | null;
  district: string;
  city: string;
  state: string;
}

export interface Order {
  id: string;
  status: OrderStatus;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  createdAt: string;
  items: Array<{
    productId: string;
    productName: string;
    unitPriceCents: number;
    quantity: number;
  }>;
  shipping: ShippingAddress;
  buyer: { name: string; email: string; phone: string; documentLast4: string };
  payment: {
    id: string;
    status: OrderStatus;
    amountCents: number;
    pixCode: string | null;
    failureReason: string | null;
    expiresAt: string;
    paidAt: string | null;
  } | null;
}
