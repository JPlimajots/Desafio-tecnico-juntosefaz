import type { OrderStatus } from '../lib/types';

const statusInfo: Record<OrderStatus, { label: string; className: string }> = {
  PENDING: { label: 'Aguardando pagamento', className: 'bg-amber-100 text-amber-800' },
  PAID: { label: 'Pago', className: 'bg-green-100 text-green-800' },
  EXPIRED: { label: 'PIX expirado', className: 'bg-stone-200 text-stone-700' },
  CANCELED: { label: 'Cancelado', className: 'bg-stone-200 text-stone-700' },
  FAILED: { label: 'Pagamento recusado', className: 'bg-red-100 text-red-800' },
  REFUNDED: { label: 'Estornado', className: 'bg-blue-100 text-blue-800' },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { label, className } = statusInfo[status];
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-sm font-medium ${className}`}>
      {label}
    </span>
  );
}
