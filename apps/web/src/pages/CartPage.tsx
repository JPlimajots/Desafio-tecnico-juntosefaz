import { Link } from 'react-router';
import { EmptyState, ProductImage } from '../components/ui';
import { maxQuantity } from '../features/cart/cart';
import { useCart } from '../features/cart/CartContext';
import { formatCents } from '../lib/format';

export function CartPage() {
  const { items, summary, update, remove } = useCart();

  if (items.length === 0) {
    return (
      <EmptyState title="Seu carrinho está vazio">
        <Link to="/" className="font-medium text-brand-700 underline">
          Escolher instrumentos
        </Link>
      </EmptyState>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <section>
        <h1 className="mb-4 text-2xl font-bold">Carrinho</h1>
        <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
          {items.map((item) => (
            <li key={item.productId} className="flex items-center gap-4 p-4">
              <div className="w-20 shrink-0">
                <ProductImage categorySlug={item.categorySlug} />
              </div>
              <div className="min-w-0 flex-1">
                <Link to={`/produtos/${item.slug}`} className="font-medium hover:text-brand-700">
                  {item.name}
                </Link>
                <p className="text-sm text-stone-500">{formatCents(item.priceCents)} cada</p>
              </div>
              <select
                aria-label={`Quantidade de ${item.name}`}
                value={item.quantity}
                onChange={(event) => update(item.productId, Number(event.target.value))}
                className="rounded-lg border border-stone-300 bg-white px-2 py-1.5"
              >
                {Array.from({ length: maxQuantity(item) }, (_, index) => index + 1).map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
              <span className="w-28 text-right font-semibold">
                {formatCents(item.priceCents * item.quantity)}
              </span>
              <button
                type="button"
                onClick={() => remove(item.productId)}
                className="text-sm text-stone-500 hover:text-red-700"
                aria-label={`Remover ${item.name}`}
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
      </section>

      <aside className="h-fit rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Resumo</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt>Subtotal ({summary.itemCount} itens)</dt>
            <dd>{formatCents(summary.subtotalCents)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Frete</dt>
            <dd>{summary.shippingCents === 0 ? 'Grátis' : formatCents(summary.shippingCents)}</dd>
          </div>
          <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-bold">
            <dt>Total</dt>
            <dd>{formatCents(summary.totalCents)}</dd>
          </div>
        </dl>
        {summary.missingForFreeShippingCents > 0 && (
          <p className="mt-3 rounded-lg bg-brand-50 p-2 text-sm text-brand-700">
            Faltam {formatCents(summary.missingForFreeShippingCents)} para o frete grátis.
          </p>
        )}
        <Link
          to="/checkout"
          className="mt-5 block rounded-lg bg-brand-600 px-4 py-3 text-center font-medium text-white hover:bg-brand-700"
        >
          Finalizar compra
        </Link>
      </aside>
    </div>
  );
}
