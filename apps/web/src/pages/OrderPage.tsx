import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { StatusBadge } from '../components/StatusBadge';
import { Button, EmptyState, ErrorState, Spinner } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { formatCents, formatCountdown, formatDateTime } from '../lib/format';
import type { Order, OrderStatus, SimulationAction } from '../lib/types';

const POLL_INTERVAL_MS = 3_000;

/** Tela do pedido. Enquanto o PIX está pendente, consulta o status a cada 3 segundos. */
export function OrderPage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();

  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['orders', id],
    queryFn: () => api<{ order: Order }>(`/orders/${encodeURIComponent(id)}`),
    // Polling só enquanto faz sentido: pago, expirado ou recusado não muda mais.
    refetchInterval: (query) =>
      query.state.data?.order.status === 'PENDING' ? POLL_INTERVAL_MS : false,
  });

  const simulate = useMutation({
    mutationFn: (action: SimulationAction) =>
      api<{ order: Order }>(`/orders/${encodeURIComponent(id)}/payment/simulate`, {
        method: 'POST',
        body: { action },
      }),
    onSuccess: (result) => {
      queryClient.setQueryData(['orders', id], result);
      void queryClient.invalidateQueries({ queryKey: ['orders'], exact: true });
    },
  });

  if (isPending) return <Spinner />;
  if (error instanceof ApiError && error.status === 404) {
    return (
      <EmptyState title="Pedido não encontrado">
        <Link to="/pedidos" className="font-medium text-brand-700 underline">
          Ver meus pedidos
        </Link>
      </EmptyState>
    );
  }
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const { order } = data;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <section className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">Pedido #{order.id.slice(0, 8)}</h1>
          <StatusBadge status={order.status} />
        </div>

        {order.status === 'PENDING' && order.payment?.pixCode ? (
          <PixPanel
            pixCode={order.payment.pixCode}
            expiresAt={order.payment.expiresAt}
            amountCents={order.totalCents}
            onSimulate={(action) => simulate.mutate(action)}
            simulating={simulate.isPending}
            simulateError={simulate.error}
          />
        ) : (
          <ResultMessage order={order} />
        )}
      </section>

      <OrderSummary order={order} />
    </div>
  );
}

function PixPanel(props: {
  pixCode: string;
  expiresAt: string;
  amountCents: number;
  onSimulate: (action: SimulationAction) => void;
  simulating: boolean;
  simulateError: unknown;
}) {
  const secondsLeft = useSecondsUntil(props.expiresAt);
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(props.pixCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2_000);
    } catch {
      // Sem permissão de área de transferência: o código continua visível para copiar à mão.
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-stone-200 bg-white p-6">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <div className="rounded-lg border border-stone-200 p-3">
            <QRCodeSVG value={props.pixCode} size={200} aria-label="QR code do PIX" />
          </div>
          <div className="w-full flex-1 space-y-3">
            <p className="text-lg">
              Pague <strong>{formatCents(props.amountCents)}</strong> com o app do seu banco.
            </p>
            <p className="text-sm text-stone-600">
              {secondsLeft > 0 ? (
                <>
                  O PIX vence em{' '}
                  <strong className="tabular-nums">{formatCountdown(secondsLeft)}</strong>.
                </>
              ) : (
                'Prazo encerrado. Atualizando…'
              )}
            </p>
            <label className="block">
              <span className="mb-1 block text-sm font-medium">PIX copia e cola</span>
              <textarea
                readOnly
                value={props.pixCode}
                rows={3}
                className="w-full resize-none rounded-lg border border-stone-300 bg-stone-50 p-2 font-mono text-xs"
                onFocus={(event) => event.target.select()}
              />
            </label>
            <Button variant="secondary" onClick={() => void copyCode()}>
              {copied ? 'Copiado!' : 'Copiar código'}
            </Button>
            <p role="status" className="flex items-center gap-2 text-sm text-stone-500">
              <span className="size-2 animate-pulse rounded-full bg-amber-500" />
              Aguardando a confirmação do pagamento…
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-5">
        <p className="font-semibold text-amber-900">Ambiente de testes (sandbox)</p>
        <p className="mt-1 text-sm text-amber-900">
          Este PIX não pode ser pago de verdade. Simule a resposta do banco:
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button disabled={props.simulating} onClick={() => props.onSimulate('approve')}>
            Simular pagamento aprovado
          </Button>
          <Button
            variant="secondary"
            disabled={props.simulating}
            onClick={() => props.onSimulate('decline')}
          >
            Recusar
          </Button>
          <Button
            variant="secondary"
            disabled={props.simulating}
            onClick={() => props.onSimulate('expire')}
          >
            Expirar
          </Button>
          <Button
            variant="secondary"
            disabled={props.simulating}
            onClick={() => props.onSimulate('cancel')}
          >
            Cancelar
          </Button>
        </div>
        {props.simulateError ? (
          <div className="mt-3">
            <ErrorState error={props.simulateError} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

const resultCopy: Record<OrderStatus, { title: string; text: string; tone: string }> = {
  PENDING: {
    title: 'Aguardando o PIX',
    text: 'Ainda estamos gerando o código de pagamento. Atualize a página em instantes.',
    tone: 'border-amber-200 bg-amber-50 text-amber-900',
  },
  PAID: {
    title: 'Pagamento confirmado!',
    text: 'Recebemos seu PIX. Seu pedido já está sendo preparado para envio.',
    tone: 'border-green-200 bg-green-50 text-green-900',
  },
  EXPIRED: {
    title: 'O PIX expirou',
    text: 'O prazo de pagamento acabou e os itens voltaram para o estoque. Você pode fazer um novo pedido.',
    tone: 'border-stone-200 bg-white text-stone-800',
  },
  CANCELED: {
    title: 'Pedido cancelado',
    text: 'O pagamento foi cancelado e os itens voltaram para o estoque.',
    tone: 'border-stone-200 bg-white text-stone-800',
  },
  FAILED: {
    title: 'Pagamento não concluído',
    text: 'O pagamento foi recusado ou não pôde ser gerado. Nenhum valor foi cobrado.',
    tone: 'border-red-200 bg-red-50 text-red-900',
  },
  REFUNDED: {
    title: 'Pagamento estornado',
    text: 'O valor foi devolvido.',
    tone: 'border-blue-200 bg-blue-50 text-blue-900',
  },
};

function ResultMessage({ order }: { order: Order }) {
  const copy = resultCopy[order.status];
  return (
    <div className={`rounded-xl border p-6 ${copy.tone}`}>
      <p className="text-xl font-semibold">{copy.title}</p>
      <p className="mt-2">{copy.text}</p>
      {order.payment?.failureReason && order.status === 'FAILED' && (
        <p className="mt-2 text-sm">Motivo: {order.payment.failureReason}</p>
      )}
      <Link to="/" className="mt-4 inline-block font-medium underline">
        Voltar para a loja
      </Link>
    </div>
  );
}

function OrderSummary({ order }: { order: Order }) {
  const { shipping } = order;
  return (
    <aside className="h-fit space-y-4 rounded-xl border border-stone-200 bg-white p-5 text-sm">
      <p className="text-stone-500">Feito em {formatDateTime(order.createdAt)}</p>
      <ul className="space-y-2">
        {order.items.map((item) => (
          <li key={item.productId} className="flex justify-between gap-2">
            <span>
              {item.quantity}× {item.productName}
            </span>
            <span>{formatCents(item.unitPriceCents * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1 border-t border-stone-200 pt-3">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{formatCents(order.subtotalCents)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Frete</dt>
          <dd>{order.shippingCents === 0 ? 'Grátis' : formatCents(order.shippingCents)}</dd>
        </div>
        <div className="flex justify-between text-base font-bold">
          <dt>Total</dt>
          <dd>{formatCents(order.totalCents)}</dd>
        </div>
      </dl>
      <div className="border-t border-stone-200 pt-3 text-stone-600">
        <p className="font-medium text-stone-800">Entrega</p>
        <p>
          {shipping.street}, {shipping.number}
          {shipping.complement ? ` - ${shipping.complement}` : ''}
        </p>
        <p>
          {shipping.district} · {shipping.city}/{shipping.state} · CEP {shipping.zipCode}
        </p>
      </div>
    </aside>
  );
}

/** Segundos até uma data, atualizado a cada segundo (para a contagem regressiva). */
function useSecondsUntil(iso: string) {
  const target = new Date(iso).getTime();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, []);

  return Math.max(0, Math.ceil((target - now) / 1_000));
}
