import { describe, expect, it } from 'vitest';
import { buildTestApp } from '../helpers/test-app.js';

describe('GET /api/v1/health', () => {
  it('responde 200 quando o banco está de pé', async () => {
    const app = await buildTestApp({ checkDatabase: async () => true });
    const response = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok', database: 'up' });
    await app.close();
  });

  it('responde 503 quando o banco está fora', async () => {
    const app = await buildTestApp({ checkDatabase: async () => false });
    const response = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(response.statusCode).toBe(503);
    await app.close();
  });

  it('usa o formato padrão de erro para rotas inexistentes', async () => {
    const app = await buildTestApp();
    const response = await app.inject({ method: 'GET', url: '/api/v1/nao-existe' });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Rota não encontrada' },
    });
    await app.close();
  });

  it('gera a documentação OpenAPI com todas as rotas', async () => {
    const app = await buildTestApp();
    const response = await app.inject({ method: 'GET', url: '/docs/json' });
    expect(response.statusCode).toBe(200);
    expect(Object.keys(response.json().paths)).toEqual(
      expect.arrayContaining(['/api/v1/products', '/api/v1/orders', '/api/v1/orders/{id}']),
    );
    await app.close();
  });
});
