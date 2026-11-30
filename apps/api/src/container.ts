import type { PrismaClient } from '@prisma/client';
import { AuthenticateUser } from './application/use-cases/auth/authenticate-user.js';
import { GetCurrentUser } from './application/use-cases/auth/get-current-user.js';
import { RegisterUser } from './application/use-cases/auth/register-user.js';
import { GetProduct } from './application/use-cases/catalog/get-product.js';
import { ListCategories } from './application/use-cases/catalog/list-categories.js';
import { ListProducts } from './application/use-cases/catalog/list-products.js';
import type { Env } from './infra/config/env.js';
import { isDatabaseUp } from './infra/db/prisma.js';
import { PrismaProductRepository } from './infra/db/repositories/prisma-product-repository.js';
import { PrismaUserRepository } from './infra/db/repositories/prisma-user-repository.js';
import { Argon2PasswordHasher } from './infra/security/argon2-password-hasher.js';

/**
 * Monta o grafo de dependências: repositórios concretos entram nos casos de uso, e os
 * casos de uso entram nas rotas. É injeção de dependência feita à mão, sem framework:
 * simples de ler e fácil de trocar peças nos testes.
 */
export function createContainer({ env, prisma }: { env: Env; prisma: PrismaClient }) {
  const users = new PrismaUserRepository(prisma);
  const products = new PrismaProductRepository(prisma);
  const hasher = new Argon2PasswordHasher();

  return {
    env,
    checkDatabase: () => isDatabaseUp(prisma),
    useCases: {
      registerUser: new RegisterUser(users, hasher),
      authenticateUser: new AuthenticateUser(users, hasher),
      getCurrentUser: new GetCurrentUser(users),
      listProducts: new ListProducts(products),
      getProduct: new GetProduct(products),
      listCategories: new ListCategories(products),
    },
  };
}

export type Container = ReturnType<typeof createContainer>;
