import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PaymentGatewayError } from '../../src/application/errors.js';
import { ExpireOverduePayments } from '../../src/application/use-cases/payments/expire-overdue-payments.js';
import { PrismaPaymentRepository } from '../../src/infra/db/repositories/prisma-payment-repository.js';
import { FakeGateway } from '../../src/infra/gateways/fake/fake-gateway.js';
import { buildTestApp, prisma, resetDatabase } from '../helpers/test-app.js';

const checkoutData = {
  shipping: {
    zipCode: '01310-100',
    street: 'Avenida Paulista',
    number: '1000',
    district: 'Bela Vista',
    city: 'São Paulo',
    state: 'sp',
  },
  buyer: {
    name: 'Ana Souza',
    email: 'ana@exemplo.com',
    phone: '(11) 98765-4321',
    document: '529.982.247-25',
  },
};

// Relógio controlável: os testes de expiração "avançam o tempo" sem esperar 30 minutos.
let now = new Date('2026-12-01T12:00:00Z');
const clock = { now: () => now };
const advanceMinutes = (minutes: number) => {
  now = new Date(now.getTime() + minutes * 60_000);
};

describe('pedidos e pagamento PIX', () => {
  let app: FastifyInstance;
  let gateway: FakeGateway;
  let session: string;
  let guitarra: { id: string };
  let palheta: { id: string };

  beforeAll(async () => {
    gateway = new FakeGateway();
    app = await buildTestApp({ gateway, clock });
  });
  afterAll(() => app.close());

  beforeEach(async () => {
    await resetDatabase();
    now = new Date('2026-12-01T12:00:00Z');
    const category = await prisma.category.create({ data: { slug: 'cordas', name: 'Cordas' } });
    const base = { description: 'Descrição', brand: 'Marca', categoryId: category.id };
    guitarra = await prisma.product.create({
      data: { ...base, slug: 'guitarra', name: 'Guitarra', priceCents: 200_000, stock: 3 },
    });
    palheta = await prisma.product.create({
      data: { ...base, slug: 'palheta', name: 'Palheta', priceCents: 500, stock: 10 },
    });
    session = await registerAndLogin('ana@exemplo.com');
  });

  async function registerAndLogin(email: string) {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: { name: 'Cliente Teste', email, password: 'senha-forte-123' },
    });
    return response.cookies.find((cookie) => cookie.name === 'session')!.value;
  }

  const createOrder = (
    items: Array<{ productId: string; quantity: number }>,
    options: { cookie?: string; idempotencyKey?: string; body?: object } = {},
  ) =>
    app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      cookies: { session: options.cookie ?? session },
      headers: options.idempotencyKey ? { 'idempotency-key': options.idempotencyKey } : {},
      payload: { ...checkoutData, items, ...options.body },
    });

  const getOrder = (id: string, cookie = session) =>
    app.inject({ method: 'GET', url: `/api/v1/orders/${id}`, cookies: { session: cookie } });

  const simulate = (id: string, action: string) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/orders/${id}/payment/simulate`,
      cookies: { session },
      payload: { action },
    });

  const stockOf = async (id: string) =>
    (await prisma.product.findUniqueOrThrow({ where: { id } })).stock;

  it('exige login', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/orders' });
    expect(response.statusCode).toBe(401);
  });

  it('cria o pedido com preços do banco, reserva o estoque e gera o PIX', async () => {
    const response = await createOrder([{ productId: palheta.id, quantity: 2 }]);

    expect(response.statusCode).toBe(201);
    const { order } = response.json();
    expect(order).toMatchObject({
      status: 'PENDING',
      subtotalCents: 1_000,
      shippingCents: 4_990,
      totalCents: 5_990,
      shipping: { zipCode: '01310100', state: 'SP' },
      buyer: { phone: '11987654321', documentLast4: '4725' },
      items: [{ productName: 'Palheta', unitPriceCents: 500, quantity: 2 }],
      payment: { status: 'PENDING', amountCents: 5_990 },
    });
    expect(order.payment.pixCode).toMatch(/^FAKE-PIX-/);
    expect(new Date(order.payment.expiresAt).toISOString()).toBe('2026-12-01T12:30:00.000Z');
    expect(order.payment).not.toHaveProperty('gatewayPaymentId');
    expect(await stockOf(palheta.id)).toBe(8);
  });

  it('dá frete grátis a partir de R$ 1.500', async () => {
    const { order } = (await createOrder([{ productId: guitarra.id, quantity: 1 }])).json();
    expect(order).toMatchObject({ subtotalCents: 200_000, shippingCents: 0, totalCents: 200_000 });
  });

  it('com a mesma Idempotency-Key devolve o mesmo pedido sem reservar de novo', async () => {
    const idempotencyKey = randomUUID();
    const first = await createOrder([{ productId: palheta.id, quantity: 1 }], { idempotencyKey });
    const second = await createOrder([{ productId: palheta.id, quantity: 1 }], { idempotencyKey });

    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(200);
    expect(second.json().order.id).toBe(first.json().order.id);
    expect(await stockOf(palheta.id)).toBe(9);
    expect(await prisma.order.count()).toBe(1);
  });

  it('recusa quando falta estoque e não grava nada', async () => {
    const response = await createOrder([
      { productId: palheta.id, quantity: 1 },
      { productId: guitarra.id, quantity: 4 },
    ]);

    expect(response.statusCode).toBe(409);
    expect(response.json().error).toMatchObject({
      code: 'INSUFFICIENT_STOCK',
      details: { productId: guitarra.id, productName: 'Guitarra' },
    });
    expect(await stockOf(palheta.id)).toBe(10);
    expect(await prisma.order.count()).toBe(0);
  });

  it('soma linhas repetidas do mesmo produto antes de checar o limite de 5', async () => {
    const response = await createOrder([
      { productId: palheta.id, quantity: 3 },
      { productId: palheta.id, quantity: 3 },
    ]);
    expect(response.statusCode).toBe(422);
    expect(response.json().error.message).toBe('Máximo de 5 unidades por produto');
  });

  it('com duas compras simultâneas da última unidade, só uma passa', async () => {
    await prisma.product.update({ where: { id: guitarra.id }, data: { stock: 1 } });
    const otherSession = await registerAndLogin('bruno@exemplo.com');

    const responses = await Promise.all([
      createOrder([{ productId: guitarra.id, quantity: 1 }]),
      createOrder([{ productId: guitarra.id, quantity: 1 }], { cookie: otherSession }),
    ]);

    expect(responses.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    expect(responses.find((r) => r.statusCode === 409)!.json().error.code).toBe(
      'INSUFFICIENT_STOCK',
    );
    expect(await stockOf(guitarra.id)).toBe(0);
  });

  it('valida CPF, CEP e UF', async () => {
    const invalidCpf = await createOrder([{ productId: palheta.id, quantity: 1 }], {
      body: { buyer: { ...checkoutData.buyer, document: '529.982.247-26' } },
    });
    expect(invalidCpf.statusCode).toBe(422);
    expect(invalidCpf.json().error.details).toEqual([
      { path: 'buyer.document', message: 'CPF inválido' },
    ]);

    const invalidAddress = await createOrder([{ productId: palheta.id, quantity: 1 }], {
      body: { shipping: { ...checkoutData.shipping, zipCode: '123', state: 'XX' } },
    });
    const paths = invalidAddress.json().error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['shipping.zipCode', 'shipping.state']));
  });

  it('responde 404 para produto inexistente', async () => {
    const response = await createOrder([{ productId: randomUUID(), quantity: 1 }]);
    expect(response.statusCode).toBe(404);
  });

  it('se o gateway falha, o pedido vira FAILED e o estoque volta', async () => {
    gateway.failNextCall(new PaymentGatewayError('Gateway de pagamento indisponível', true));

    const response = await createOrder([{ productId: palheta.id, quantity: 2 }]);

    expect(response.statusCode).toBe(502);
    expect(response.json().error.message).toBe('Gateway de pagamento indisponível');
    const order = await prisma.order.findFirstOrThrow({ include: { payment: true } });
    expect(order.status).toBe('FAILED');
    expect(order.payment?.failureReason).toBe('Gateway de pagamento indisponível');
    expect(await stockOf(palheta.id)).toBe(10);
  });

  it('não mostra o pedido para outro usuário', async () => {
    const { order } = (await createOrder([{ productId: palheta.id, quantity: 1 }])).json();
    const otherSession = await registerAndLogin('bruno@exemplo.com');
    expect((await getOrder(order.id, otherSession)).statusCode).toBe(404);
  });

  it('simular aprovação marca o pedido como PAID e mantém o estoque baixado', async () => {
    const { order } = (await createOrder([{ productId: palheta.id, quantity: 2 }])).json();

    const response = await simulate(order.id, 'approve');

    expect(response.statusCode).toBe(200);
    expect(response.json().order).toMatchObject({ status: 'PAID', payment: { status: 'PAID' } });
    expect(response.json().order.payment.paidAt).not.toBeNull();
    expect(await stockOf(palheta.id)).toBe(8);
  });

  it('simular recusa marca FAILED e devolve o estoque', async () => {
    const { order } = (await createOrder([{ productId: palheta.id, quantity: 2 }])).json();
    const response = await simulate(order.id, 'decline');
    expect(response.json().order.status).toBe('FAILED');
    expect(await stockOf(palheta.id)).toBe(10);
  });

  it('não deixa simular de novo um pagamento já finalizado', async () => {
    const { order } = (await createOrder([{ productId: palheta.id, quantity: 1 }])).json();
    await simulate(order.id, 'approve');
    const response = await simulate(order.id, 'cancel');
    expect(response.statusCode).toBe(409);
  });

  it('registra cada mudança na trilha de eventos do pagamento', async () => {
    const { order } = (await createOrder([{ productId: palheta.id, quantity: 1 }])).json();
    await simulate(order.id, 'approve');

    const events = await prisma.paymentEvent.findMany({ orderBy: { createdAt: 'asc' } });
    expect(events.map((e) => [e.source, e.toStatus, e.applied])).toEqual([
      ['CREATE', 'PENDING', true],
      ['SIMULATION', 'PAID', true],
    ]);
  });

  it('ao consultar um PIX vencido, expira na hora e devolve o estoque', async () => {
    const { order } = (await createOrder([{ productId: palheta.id, quantity: 3 }])).json();

    advanceMinutes(29);
    expect((await getOrder(order.id)).json().order.status).toBe('PENDING');

    advanceMinutes(2);
    const response = await getOrder(order.id);
    expect(response.json().order).toMatchObject({
      status: 'EXPIRED',
      payment: { status: 'EXPIRED' },
    });
    expect(await stockOf(palheta.id)).toBe(10);

    // PIX vencido não pode mais ser aprovado.
    expect((await simulate(order.id, 'approve')).statusCode).toBe(409);
  });

  it('o job de expiração expira os PIX vencidos uma única vez', async () => {
    await createOrder([{ productId: palheta.id, quantity: 1 }]);
    await createOrder([{ productId: palheta.id, quantity: 1 }]);
    advanceMinutes(31);

    const expireOverduePayments = new ExpireOverduePayments({
      payments: new PrismaPaymentRepository(prisma),
      clock,
    });
    expect(await expireOverduePayments.execute()).toEqual({ expired: 2 });
    expect(await expireOverduePayments.execute()).toEqual({ expired: 0 });
    expect(await stockOf(palheta.id)).toBe(10);
  });

  it('lista o histórico do usuário, do mais recente para o mais antigo', async () => {
    const first = (await createOrder([{ productId: palheta.id, quantity: 1 }])).json().order;
    const second = (await createOrder([{ productId: palheta.id, quantity: 2 }])).json().order;

    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/orders',
      cookies: { session },
    });
    expect(response.json().items.map((o: { id: string }) => o.id)).toEqual([second.id, first.id]);
  });
});
