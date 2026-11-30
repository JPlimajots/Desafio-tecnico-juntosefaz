import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Button, ErrorState, Field } from '../components/ui';
import { useCurrentUser } from '../features/auth/use-auth';
import { useCart } from '../features/cart/CartContext';
import { api, ApiError } from '../lib/api';
import { formatCents } from '../lib/format';
import type { Order } from '../lib/types';

// prettier-ignore
const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

const emptyShipping = {
  zipCode: '',
  street: '',
  number: '',
  complement: '',
  district: '',
  city: '',
  state: '',
};

export function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const cart = useCart();
  const { data: user } = useCurrentUser();

  const [buyer, setBuyer] = useState({
    name: user?.name ?? '',
    email: user?.email ?? '',
    phone: '',
    document: '',
  });
  const [shipping, setShipping] = useState(emptyShipping);
  // Uma chave por tentativa de compra: duplo clique ou retry de rede não criam dois pedidos.
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const createOrder = useMutation({
    mutationFn: () =>
      api<{ order: Order }>('/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: {
          items: cart.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
          buyer,
          shipping: { ...shipping, complement: shipping.complement || undefined },
        },
      }),
    onSuccess: ({ order }) => {
      queryClient.setQueryData(['orders', order.id], { order });
      cart.clear();
      navigate(`/pedidos/${order.id}`, { replace: true });
    },
    onError: (error) => {
      // Se a API respondeu (erro de validação, estoque, gateway), a próxima tentativa é
      // outra compra e precisa de chave nova. Se a requisição nem chegou (status 0),
      // mantemos a chave: talvez o pedido tenha sido criado e o retry deve reencontrá-lo.
      if (error instanceof ApiError && error.status !== 0) {
        setIdempotencyKey(crypto.randomUUID());
      }
    },
  });

  if (cart.items.length === 0 && !createOrder.isSuccess) return <Navigate to="/carrinho" replace />;

  const errors = createOrder.error instanceof ApiError ? createOrder.error.fieldErrors() : {};
  const hasFieldErrors = Object.keys(errors).length > 0;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    createOrder.mutate();
  }

  const buyerField = (name: keyof typeof buyer) => ({
    value: buyer[name],
    onChange: (event: ChangeEvent<HTMLInputElement>) =>
      setBuyer({ ...buyer, [name]: event.target.value }),
    error: errors[`buyer.${name}`],
  });
  const shippingField = (name: keyof typeof shipping) => ({
    value: shipping[name],
    onChange: (event: ChangeEvent<HTMLInputElement>) =>
      setShipping({ ...shipping, [name]: event.target.value }),
    error: errors[`shipping.${name}`],
  });

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Finalizar compra</h1>

        <fieldset className="rounded-xl border border-stone-200 bg-white p-5">
          <legend className="px-1 font-semibold">Seus dados</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome completo" autoComplete="name" {...buyerField('name')} />
            <Field label="E-mail" type="email" autoComplete="email" {...buyerField('email')} />
            <Field
              label="Celular"
              type="tel"
              autoComplete="tel"
              placeholder="(11) 98765-4321"
              {...buyerField('phone')}
            />
            <Field
              label="CPF"
              inputMode="numeric"
              placeholder="000.000.000-00"
              {...buyerField('document')}
            />
          </div>
          <p className="mt-3 text-xs text-stone-500">Guardamos só os 4 últimos dígitos do CPF.</p>
        </fieldset>

        <fieldset className="rounded-xl border border-stone-200 bg-white p-5">
          <legend className="px-1 font-semibold">Endereço de entrega</legend>
          <div className="grid gap-4 sm:grid-cols-6">
            <Field
              label="CEP"
              inputMode="numeric"
              autoComplete="postal-code"
              placeholder="00000-000"
              className="sm:col-span-2"
              {...shippingField('zipCode')}
            />
            <Field
              label="Rua"
              autoComplete="address-line1"
              className="sm:col-span-4"
              {...shippingField('street')}
            />
            <Field label="Número" className="sm:col-span-2" {...shippingField('number')} />
            <Field
              label="Complemento (opcional)"
              className="sm:col-span-4"
              {...shippingField('complement')}
            />
            <Field label="Bairro" className="sm:col-span-2" {...shippingField('district')} />
            <Field
              label="Cidade"
              autoComplete="address-level2"
              className="sm:col-span-3"
              {...shippingField('city')}
            />
            <label className="block sm:col-span-1">
              <span className="mb-1 block text-sm font-medium text-stone-700">UF</span>
              <select
                value={shipping.state}
                onChange={(event) => setShipping({ ...shipping, state: event.target.value })}
                aria-invalid={Boolean(errors['shipping.state'])}
                className="w-full rounded-lg border border-stone-300 bg-white px-2 py-2 aria-invalid:border-red-400"
              >
                <option value="">--</option>
                {UFS.map((uf) => (
                  <option key={uf}>{uf}</option>
                ))}
              </select>
              {errors['shipping.state'] && (
                <span className="mt-1 block text-sm text-red-700">{errors['shipping.state']}</span>
              )}
            </label>
          </div>
        </fieldset>
      </div>

      <aside className="h-fit space-y-4 rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Seu pedido</h2>
        <ul className="space-y-2 text-sm">
          {cart.items.map((item) => (
            <li key={item.productId} className="flex justify-between gap-2">
              <span>
                {item.quantity}× {item.name}
              </span>
              <span>{formatCents(item.priceCents * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t border-stone-200 pt-3 text-sm">
          <div className="flex justify-between">
            <dt>Frete</dt>
            <dd>
              {cart.summary.shippingCents === 0
                ? 'Grátis'
                : formatCents(cart.summary.shippingCents)}
            </dd>
          </div>
          <div className="flex justify-between text-base font-bold">
            <dt>Total</dt>
            <dd>{formatCents(cart.summary.totalCents)}</dd>
          </div>
        </dl>
        {createOrder.error && (
          <ErrorState
            error={
              hasFieldErrors
                ? new ApiError(422, 'VALIDATION_ERROR', 'Confira os campos destacados.')
                : createOrder.error
            }
          />
        )}
        <Button type="submit" className="w-full" disabled={createOrder.isPending}>
          {createOrder.isPending ? 'Gerando PIX…' : 'Pagar com PIX'}
        </Button>
        <p className="text-xs text-stone-500">
          O valor final é confirmado pela loja ao gerar o PIX.
        </p>
      </aside>
    </form>
  );
}
