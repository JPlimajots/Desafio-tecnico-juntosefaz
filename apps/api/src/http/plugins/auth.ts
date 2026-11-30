import jwt from '@fastify/jwt';
import type { CookieSerializeOptions } from '@fastify/cookie';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { UnauthorizedError } from '../../domain/errors.js';
import type { Env } from '../../infra/config/env.js';

export const SESSION_COOKIE = 'session';

interface SessionPayload {
  sub: string;
  name: string;
}

// Ensina ao TypeScript o formato do token e o decorator "authenticate".
declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: SessionPayload;
    user: SessionPayload;
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest) => Promise<void>;
  }
}

/**
 * Sessão com JWT guardado num cookie httpOnly: o JavaScript da página não consegue ler
 * o token, o que protege contra roubo por XSS. sameSite=lax impede que outros sites
 * disparem requisições autenticadas (proteção básica contra CSRF).
 */
export async function registerAuth(app: FastifyInstance, env: Env) {
  await app.register(jwt, {
    secret: env.JWT_SECRET,
    cookie: { cookieName: SESSION_COOKIE, signed: false },
    sign: { expiresIn: env.JWT_EXPIRES_IN },
  });

  app.decorate('authenticate', async (request: FastifyRequest) => {
    try {
      await request.jwtVerify();
    } catch {
      throw new UnauthorizedError();
    }
  });
}

export function sessionCookieOptions(env: Env): CookieSerializeOptions {
  return { httpOnly: true, sameSite: 'lax', secure: env.COOKIE_SECURE, path: '/' };
}

export async function startSession(
  reply: FastifyReply,
  env: Env,
  user: { id: string; name: string },
) {
  const token = await reply.jwtSign({ sub: user.id, name: user.name });
  reply.setCookie(SESSION_COOKIE, token, sessionCookieOptions(env));
}
