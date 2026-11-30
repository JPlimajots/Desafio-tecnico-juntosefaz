import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, EmptyState, ErrorState, ProductImage, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { formatCents } from '../lib/format';
import type { Category, Product, ProductPage } from '../lib/types';

/** Vitrine. Filtro, busca e página ficam na URL: dá para compartilhar e o "voltar" funciona. */
export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const category = params.get('categoria') ?? '';
  const search = params.get('busca') ?? '';
  const page = Number(params.get('pagina') ?? '1');
  const [searchInput, setSearchInput] = useState(search);

  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<{ items: Category[] }>('/categories'),
    staleTime: 10 * 60_000,
  });

  const products = useQuery({
    queryKey: ['products', { category, search, page }],
    queryFn: () => {
      const query = new URLSearchParams({ page: String(page), pageSize: '12' });
      if (category) query.set('category', category);
      if (search) query.set('search', search);
      return api<ProductPage>(`/products?${query}`);
    },
    // Mantém a página anterior na tela enquanto a próxima carrega (sem "piscar").
    placeholderData: keepPreviousData,
  });

  function updateParams(changes: Record<string, string>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next);
  }

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    updateParams({ busca: searchInput.trim(), pagina: '' });
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-3xl font-bold tracking-tight">Instrumentos para todo palco</h1>
        <p className="mt-1 text-stone-600">
          Frete grátis a partir de R$ 1.500 e pagamento instantâneo via PIX.
        </p>
      </section>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          <CategoryChip
            active={!category}
            onClick={() => updateParams({ categoria: '', pagina: '' })}
          >
            Todos
          </CategoryChip>
          {categories.data?.items.map((item) => (
            <CategoryChip
              key={item.id}
              active={category === item.slug}
              onClick={() => updateParams({ categoria: item.slug, pagina: '' })}
            >
              {item.name}
            </CategoryChip>
          ))}
        </div>
        <form onSubmit={handleSearch} className="flex gap-2" role="search">
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Buscar por nome ou marca"
            aria-label="Buscar produtos"
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 md:w-64"
          />
          <Button type="submit" variant="secondary">
            Buscar
          </Button>
        </form>
      </div>

      {products.isPending ? (
        <Spinner />
      ) : products.error ? (
        <ErrorState error={products.error} onRetry={() => void products.refetch()} />
      ) : products.data.items.length === 0 ? (
        <EmptyState title="Nenhum produto encontrado">
          Tente outra busca ou{' '}
          <button
            type="button"
            className="font-medium text-brand-700 underline"
            onClick={() => {
              setSearchInput('');
              setParams(new URLSearchParams());
            }}
          >
            veja todos os produtos
          </button>
          .
        </EmptyState>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
            {products.data.items.map((product) => (
              <li key={product.id}>
                <ProductCard product={product} />
              </li>
            ))}
          </ul>
          {products.data.totalPages > 1 && (
            <nav className="flex items-center justify-center gap-4" aria-label="Paginação">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => updateParams({ pagina: String(page - 1) })}
              >
                Anterior
              </Button>
              <span className="text-sm text-stone-600">
                Página {products.data.page} de {products.data.totalPages}
              </span>
              <Button
                variant="secondary"
                disabled={page >= products.data.totalPages}
                onClick={() => updateParams({ pagina: String(page + 1) })}
              >
                Próxima
              </Button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

function CategoryChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
        active
          ? 'bg-brand-600 text-white'
          : 'bg-white text-stone-700 ring-1 ring-stone-300 hover:bg-stone-100'
      }`}
    >
      {children}
    </button>
  );
}

function ProductCard({ product }: { product: Product }) {
  const soldOut = product.stock === 0;
  return (
    <Link
      to={`/produtos/${product.slug}`}
      className="group block h-full rounded-xl border border-stone-200 bg-white p-4 transition-shadow hover:shadow-md"
    >
      <ProductImage categorySlug={product.category.slug} />
      <p className="mt-3 text-xs font-medium tracking-wide text-stone-500 uppercase">
        {product.brand}
      </p>
      <h2 className="font-semibold group-hover:text-brand-700">{product.name}</h2>
      <div className="mt-2 flex items-center justify-between">
        <span className="text-lg font-bold">{formatCents(product.priceCents)}</span>
        {soldOut && <span className="text-sm font-medium text-red-700">Esgotado</span>}
      </div>
    </Link>
  );
}
