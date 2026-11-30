import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState, ErrorState, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { formatCents, formatDateTime } from '../lib/format';
import type { Order } from '../lib/types';

export function OrdersPage() {
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['orders'],
    queryFn: () => api<{ items: Order[] }>('/orders'),
  });

  if (isPending) return <Spinner />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;

  if (data.items.length === 0) {
    return (
      <EmptyState title="Você ainda não fez pedidos">
        <Link to="/" className="font-medium text-brand-700 underline">
          Conhecer a loja
        </Link>
      </EmptyState>
    );
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Meus pedidos</h1>
      <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
        {data.items.map((order) => (
          <li key={order.id}>
            <Link
              to={`/pedidos/${order.id}`}
              className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-stone-50"
            >
              <div>
                <p className="font-medium">Pedido #{order.id.slice(0, 8)}</p>
                <p className="text-sm text-stone-500">
                  {formatDateTime(order.createdAt)} ·{' '}
                  {order.items.reduce((total, item) => total + item.quantity, 0)} itens
                </p>
              </div>
              <div className="flex items-center gap-4">
                <StatusBadge status={order.status} />
                <span className="w-28 text-right font-semibold">
                  {formatCents(order.totalCents)}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
