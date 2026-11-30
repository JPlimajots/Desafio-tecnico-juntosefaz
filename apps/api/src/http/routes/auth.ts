import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Container } from '../../container.js';
import { SESSION_COOKIE, sessionCookieOptions, startSession } from '../plugins/auth.js';

const userSchema = z.object({ id: z.uuid(), name: z.string(), email: z.string() });

// Limite mais apertado nas rotas de login/cadastro para dificultar ataques de força bruta.
const strictRateLimit = { rateLimit: { max: 10, timeWindow: '1 minute' } };

export const authRoutes =
  ({ env, useCases }: Container): FastifyPluginAsyncZod =>
  async (app) => {
    app.post(
      '/auth/register',
      {
        config: strictRateLimit,
        schema: {
          tags: ['auth'],
          summary: 'Cria uma conta e já inicia a sessão',
          body: z.object({
            name: z.string().trim().min(2, 'Informe seu nome').max(80),
            email: z.email('E-mail inválido').max(254),
            // 72 é o limite prático de vários algoritmos de hash; acima disso não agrega.
            password: z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres').max(72),
          }),
          response: { 201: z.object({ user: userSchema }) },
        },
      },
      async (request, reply) => {
        const user = await useCases.registerUser.execute(request.body);
        await startSession(reply, env, user);
        return reply.status(201).send({ user });
      },
    );

    app.post(
      '/auth/login',
      {
        config: strictRateLimit,
        schema: {
          tags: ['auth'],
          summary: 'Autentica e inicia a sessão (cookie httpOnly)',
          body: z.object({
            email: z.email('E-mail inválido'),
            password: z.string().min(1, 'Informe a senha').max(72),
          }),
          response: { 200: z.object({ user: userSchema }) },
        },
      },
      async (request, reply) => {
        const user = await useCases.authenticateUser.execute(request.body);
        await startSession(reply, env, user);
        return { user };
      },
    );

    app.post(
      '/auth/logout',
      { schema: { tags: ['auth'], summary: 'Encerra a sessão' } },
      async (_request, reply) => {
        reply.clearCookie(SESSION_COOKIE, sessionCookieOptions(env));
        return reply.status(204).send();
      },
    );

    app.get(
      '/auth/me',
      {
        preHandler: app.authenticate,
        schema: {
          tags: ['auth'],
          summary: 'Usuário da sessão atual',
          response: { 200: z.object({ user: userSchema }) },
        },
      },
      async (request) => {
        const user = await useCases.getCurrentUser.execute(request.user.sub);
        return { user };
      },
    );
  };
