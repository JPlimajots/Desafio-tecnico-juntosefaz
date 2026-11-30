import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp, prisma, resetDatabase } from '../helpers/test-app.js';

const newUser = { name: 'Ana Souza', email: 'Ana@Exemplo.com', password: 'senha-forte-123' };

function sessionCookie(response: { cookies: Array<{ name: string; value: string }> }) {
  return response.cookies.find((cookie) => cookie.name === 'session');
}

describe('autenticação', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(() => app.close());
  beforeEach(() => resetDatabase());

  const register = (body: object = newUser) =>
    app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: body });
  const login = (email: string, password: string) =>
    app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email, password } });

  it('cadastra, normaliza o e-mail e já inicia a sessão com cookie httpOnly', async () => {
    const response = await register();

    expect(response.statusCode).toBe(201);
    expect(response.json().user).toMatchObject({ name: 'Ana Souza', email: 'ana@exemplo.com' });
    expect(sessionCookie(response)).toMatchObject({ httpOnly: true, sameSite: 'Lax' });
  });

  it('guarda a senha como hash, nunca em texto puro', async () => {
    await register();
    const saved = await prisma.user.findUniqueOrThrow({ where: { email: 'ana@exemplo.com' } });
    expect(saved.passwordHash).not.toContain(newUser.password);
    expect(saved.passwordHash).toMatch(/^\$argon2id\$/);
  });

  it('não permite dois cadastros com o mesmo e-mail', async () => {
    await register();
    const response = await register({ ...newUser, email: 'ana@exemplo.com' });
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('CONFLICT');
  });

  it('valida os campos e diz qual está errado', async () => {
    const response = await register({ name: 'A', email: 'nao-e-email', password: '123' });
    expect(response.statusCode).toBe(422);
    const paths = response.json().error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  it('faz login com e-mail em qualquer caixa', async () => {
    await register();
    const response = await login('ANA@exemplo.com', newUser.password);
    expect(response.statusCode).toBe(200);
    expect(sessionCookie(response)?.value).toBeTruthy();
  });

  it('usa a mesma mensagem para senha errada e e-mail inexistente', async () => {
    await register();
    const wrongPassword = await login(newUser.email, 'senha-errada');
    const unknownEmail = await login('ninguem@exemplo.com', 'qualquer-coisa');

    expect(wrongPassword.statusCode).toBe(401);
    expect(unknownEmail.statusCode).toBe(401);
    expect(wrongPassword.json().error.message).toBe(unknownEmail.json().error.message);
  });

  it('GET /auth/me devolve o usuário da sessão e exige o cookie', async () => {
    const registered = await register();
    const cookie = sessionCookie(registered)!;

    const withCookie = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      cookies: { session: cookie.value },
    });
    expect(withCookie.statusCode).toBe(200);
    expect(withCookie.json().user.email).toBe('ana@exemplo.com');

    const withoutCookie = await app.inject({ method: 'GET', url: '/api/v1/auth/me' });
    expect(withoutCookie.statusCode).toBe(401);
  });

  it('rejeita token adulterado', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      cookies: { session: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.assinatura-falsa' },
    });
    expect(response.statusCode).toBe(401);
  });

  it('logout apaga o cookie de sessão', async () => {
    const response = await app.inject({ method: 'POST', url: '/api/v1/auth/logout' });
    expect(response.statusCode).toBe(204);
    const cookie = sessionCookie(response) as { value: string; expires?: Date } | undefined;
    expect(cookie?.value).toBe('');
    expect(cookie?.expires?.getTime()).toBeLessThan(Date.now());
  });
});
