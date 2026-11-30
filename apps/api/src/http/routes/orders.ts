import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Container } from '../../container.js';
import { MAX_QUANTITY_PER_ITEM } from '../../domain/order-pricing.js';
import { PAYMENT_STATUSES } from '../../domain/payment-status.js';

// prettier-ignore
const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const;

const onlyDigits = (value: string) => value.replace(/\D/g, '');

// Aqui validamos o FORMATO dos dados. Regras de negócio (CPF válido, limite somando
// linhas repetidas, estoque) ficam no caso de uso.
const createOrderBody = z.object({
  items: z
    .array(
      z.object({
        productId: z.uuid('Produto inválido'),
        quantity: z.int().min(1).max(MAX_QUANTITY_PER_ITEM),
      }),
    )
    .min(1, 'O carrinho está vazio')
    .max(20),
  shipping: z.object({
    zipCode: z.string().transform(onlyDigits).pipe(z.string().length(8, 'CEP inválido')),
    street: z.string().trim().min(2, 'Informe a rua').max(120),
    number: z.string().trim().min(1, 'Informe o número').max(10),
    complement: z.string().trim().max(60).optional(),
    district: z.string().trim().min(2, 'Informe o bairro').max(60),
    city: z.string().trim().min(2, 'Informe a cidade').max(60),
    state: z.string().trim().toUpperCase().pipe(z.enum(UFS, 'UF inválida')),
  }),
  buyer: z.object({
    name: z.string().trim().min(3, 'Informe o nome completo').max(80),
    email: z.email('E-mail inválido').max(254),
    phone: z
      .string()
      .transform(onlyDigits)
      .pipe(z.string().regex(/^\d{10,11}$/, 'Telefone inválido')),
    document: z.string().transform(onlyDigits).pipe(z.string().length(11, 'CPF inválido')),
  }),
});

const orderSchema = z.object({
  id: z.uuid(),
  status: z.enum(PAYMENT_STATUSES),
  subtotalCents: z.int(),
  shippingCents: z.int(),
  totalCents: z.int(),
  createdAt: z.date(),
  items: z.array(
    z.object({
      productId: z.uuid(),
      productName: z.string(),
      unitPriceCents: z.int(),
      quantity: z.int(),
    }),
  ),
  shipping: z.object({
    zipCode: z.string(),
    street: z.string(),
    number: z.string(),
    complement: z.string().nullish(),
    district: z.string(),
    city: z.string(),
    state: z.string(),
  }),
  buyer: z.object({
    name: z.string(),
    email: z.string(),
    phone: z.string(),
    documentLast4: z.string(),
  }),
  // O schema de resposta também filtra: gatewayPaymentId e userId nunca saem da API.
  payment: z
    .object({
      id: z.uuid(),
      status: z.enum(PAYMENT_STATUSES),
      amountCents: z.int(),
      pixCode: z.string().nullable(),
      failureReason: z.string().nullable(),
      expiresAt: z.date(),
      paidAt: z.date().nullable(),
    })
    .nullable(),
});

const orderParams = z.object({ id: z.uuid('Pedido inválido') });

export const orderRoutes =
  ({ useCases }: Container): FastifyPluginAsyncZod =>
  async (app) => {
    // Todas as rotas de pedido exigem login.
    app.addHook('preHandler', app.authenticate);

    app.post(
      '/orders',
      {
        schema: {
          tags: ['pedidos'],
          summary: 'Cria o pedido, reserva o estoque e gera o PIX',
          headers: z.object({ 'idempotency-key': z.uuid().optional() }),
          body: createOrderBody,
          response: {
            200: z.object({ order: orderSchema }),
            201: z.object({ order: orderSchema }),
          },
        },
      },
      async (request, reply) => {
        const { order, replayed } = await useCases.createOrder.execute({
          userId: request.user.sub,
          idempotencyKey: request.headers['idempotency-key'],
          ...request.body,
        });
        // 201 quando criou agora; 200 quando é a repetição de um pedido já criado.
        return reply.status(replayed ? 200 : 201).send({ order });
      },
    );

    app.get(
      '/orders',
      {
        schema: {
          tags: ['pedidos'],
          summary: 'Histórico de pedidos do usuário',
          response: { 200: z.object({ items: z.array(orderSchema) }) },
        },
      },
      async (request) => ({ items: await useCases.listOrders.execute(request.user.sub) }),
    );

    app.get(
      '/orders/:id',
      {
        schema: {
          tags: ['pedidos'],
          summary: 'Detalhe e status do pedido (usado no polling da tela de pagamento)',
          params: orderParams,
          response: { 200: z.object({ order: orderSchema }) },
        },
      },
      async (request) => ({
        order: await useCases.getOrder.execute({
          orderId: request.params.id,
          userId: request.user.sub,
        }),
      }),
    );

    app.post(
      '/orders/:id/payment/simulate',
      {
        schema: {
          tags: ['pedidos'],
          summary: 'Sandbox: simula o resultado do PIX no gateway',
          params: orderParams,
          body: z.object({ action: z.enum(['approve', 'decline', 'expire', 'cancel']) }),
          response: { 200: z.object({ order: orderSchema }) },
        },
      },
      async (request) => ({
        order: await useCases.simulatePayment.execute({
          orderId: request.params.id,
          userId: request.user.sub,
          action: request.body.action,
        }),
      }),
    );
  };
