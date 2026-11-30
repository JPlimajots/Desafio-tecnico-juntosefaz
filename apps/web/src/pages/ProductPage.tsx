import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button, EmptyState, ErrorState, ProductImage, Spinner } from '../components/ui';
import { maxQuantity } from '../features/cart/cart';
import { useCart } from '../features/cart/CartContext';
import { api, ApiError } from '../lib/api';
import { formatCents } from '../lib/format';
import type { Product } from '../lib/types';

export function ProductPage() {
  const { slug = '' } = useParams();
  const cart = useCart();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => api<{ product: Product }>(`/products/${encodeURIComponent(slug)}`),
  });

  if (isPending) return <Spinner />;
  if (error instanceof ApiError && error.status === 404) {
    return (
      <EmptyState title="Produto não encontrado">
        <Link to="/" className="font-medium text-brand-700 underline">
          Voltar para a loja
        </Link>
      </EmptyState>
    );
  }
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const { product } = data;
  const inCart = cart.items.find((item) => item.productId === product.id)?.quantity ?? 0;
  const available = maxQuantity(product) - inCart;

  function handleAdd() {
    cart.add(
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        brand: product.brand,
        categorySlug: product.category.slug,
        priceCents: product.priceCents,
        stock: product.stock,
      },
      quantity,
    );
    setQuantity(1);
    setAdded(true);
  }

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <ProductImage categorySlug={product.category.slug} size="lg" />
      <div>
        <Link to={`/?categoria=${product.category.slug}`} className="text-sm text-brand-700">
          {product.category.name}
        </Link>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{product.name}</h1>
        <p className="text-stone-500">{product.brand}</p>
        <p className="mt-4 text-3xl font-bold">{formatCents(product.priceCents)}</p>
        <p className="mt-4 leading-relaxed text-stone-700">{product.description}</p>

        <div className="mt-6 rounded-xl border border-stone-200 bg-white p-4">
          {product.stock === 0 ? (
            <p className="font-medium text-red-700">Produto esgotado no momento.</p>
          ) : available <= 0 ? (
            <p className="text-stone-700">
              Você já tem o máximo permitido deste produto no{' '}
              <Link to="/carrinho" className="font-medium text-brand-700 underline">
                carrinho
              </Link>
              .
            </p>
          ) : (
            <div className="flex flex-wrap items-end gap-3">
              <label>
                <span className="mb-1 block text-sm font-medium text-stone-700">Quantidade</span>
                <select
                  value={quantity}
                  onChange={(event) => setQuantity(Number(event.target.value))}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2.5"
                >
                  {Array.from({ length: available }, (_, index) => index + 1).map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              <Button onClick={handleAdd}>Adicionar ao carrinho</Button>
            </div>
          )}
          <p className="mt-3 text-sm text-stone-500">
            {product.stock > 0 && `${product.stock} em estoque · `}máximo de 5 unidades por pedido
          </p>
          {added && (
            <p role="status" className="mt-3 text-sm font-medium text-green-700">
              Adicionado!{' '}
              <Link to="/carrinho" className="underline">
                Ver carrinho
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
