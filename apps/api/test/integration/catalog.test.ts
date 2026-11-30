import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp, prisma, resetDatabase } from '../helpers/test-app.js';

async function seedCatalog() {
  const cordas = await prisma.category.create({ data: { slug: 'cordas', name: 'Cordas' } });
  const teclas = await prisma.category.create({ data: { slug: 'teclas', name: 'Teclas' } });
  const base = { description: 'Descrição', stock: 5 };
  await prisma.product.createMany({
    data: [
      {
        ...base,
        slug: 'violao',
        name: 'Violão',
        brand: 'Aurora',
        priceCents: 100_000,
        categoryId: cordas.id,
      },
      {
        ...base,
        slug: 'guitarra',
        name: 'Guitarra',
        brand: 'Valvetone',
        priceCents: 200_000,
        categoryId: cordas.id,
      },
      {
        ...base,
        slug: 'teclado',
        name: 'Teclado',
        brand: 'Sonata',
        priceCents: 150_000,
        categoryId: teclas.id,
      },
      {
        ...base,
        slug: 'inativo',
        name: 'Antigo',
        brand: 'Aurora',
        priceCents: 1_000,
        categoryId: teclas.id,
        active: false,
      },
    ],
  });
}

describe('catálogo', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(() => app.close());
  beforeEach(async () => {
    await resetDatabase();
    await seedCatalog();
  });

  const get = (url: string) => app.inject({ method: 'GET', url: `/api/v1${url}` });

  it('lista só produtos ativos, em ordem alfabética, com dados de paginação', async () => {
    const response = await get('/products');
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.items.map((p: { slug: string }) => p.slug)).toEqual([
      'guitarra',
      'teclado',
      'violao',
    ]);
    expect(body).toMatchObject({ page: 1, pageSize: 12, total: 3, totalPages: 1 });
    expect(body.items[0].category).toMatchObject({ slug: 'cordas', name: 'Cordas' });
  });

  it('filtra por categoria', async () => {
    const body = (await get('/products?category=teclas')).json();
    expect(body.items.map((p: { slug: string }) => p.slug)).toEqual(['teclado']);
  });

  it('busca por nome ou marca sem diferenciar maiúsculas', async () => {
    const body = (await get('/products?search=VALVE')).json();
    expect(body.items.map((p: { slug: string }) => p.slug)).toEqual(['guitarra']);
  });

  it('pagina os resultados', async () => {
    const body = (await get('/products?page=2&pageSize=2')).json();
    expect(body.items.map((p: { slug: string }) => p.slug)).toEqual(['violao']);
    expect(body).toMatchObject({ page: 2, total: 3, totalPages: 2 });
  });

  it('rejeita paginação inválida', async () => {
    expect((await get('/products?pageSize=500')).statusCode).toBe(422);
    expect((await get('/products?page=0')).statusCode).toBe(422);
  });

  it('mostra o detalhe de um produto pelo slug', async () => {
    const response = await get('/products/violao');
    expect(response.statusCode).toBe(200);
    expect(response.json().product).toMatchObject({ name: 'Violão', priceCents: 100_000 });
  });

  it('responde 404 para produto inexistente ou inativo', async () => {
    expect((await get('/products/nao-existe')).statusCode).toBe(404);
    expect((await get('/products/inativo')).statusCode).toBe(404);
  });

  it('lista as categorias', async () => {
    const body = (await get('/categories')).json();
    expect(body.items.map((c: { slug: string }) => c.slug)).toEqual(['cordas', 'teclas']);
  });
});
