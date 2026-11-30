import type { PrismaClient } from '@prisma/client';
import { systemClock, type Clock } from './application/ports/clock.js';
import type { PaymentGateway } from './application/ports/payment-gateway.js';
import { AuthenticateUser } from './application/use-cases/auth/authenticate-user.js';
import { GetCurrentUser } from './application/use-cases/auth/get-current-user.js';
import { RegisterUser } from './application/use-cases/auth/register-user.js';
import { GetProduct } from './application/use-cases/catalog/get-product.js';
import { ListCategories } from './application/use-cases/catalog/list-categories.js';
import { ListProducts } from './application/use-cases/catalog/list-products.js';
import { CreateOrder } from './application/use-cases/orders/create-order.js';
import { GetOrder } from './application/use-cases/orders/get-order.js';
import { ListOrders } from './application/use-cases/orders/list-orders.js';
import { ExpireOverduePayments } from './application/use-cases/payments/expire-overdue-payments.js';
import { SimulatePayment } from './application/use-cases/payments/simulate-payment.js';
import type { Env } from './infra/config/env.js';
import { isDatabaseUp } from './infra/db/prisma.js';
import { PrismaOrderRepository } from './infra/db/repositories/prisma-order-repository.js';
import { PrismaPaymentRepository } from './infra/db/repositories/prisma-payment-repository.js';
import { PrismaProductRepository } from './infra/db/repositories/prisma-product-repository.js';
import { PrismaUserRepository } from './infra/db/repositories/prisma-user-repository.js';
import { createPaymentGateway } from './infra/gateways/create-payment-gateway.js';
import { Argon2PasswordHasher } from './infra/security/argon2-password-hasher.js';

export interface ContainerDeps {
  env: Env;
  prisma: PrismaClient;
  /** Opcionais: os testes passam um gateway falso e um relógio controlável. */
  gateway?: PaymentGateway;
  clock?: Clock;
}

/**
 * Monta o grafo de dependências: repositórios concretos entram nos casos de uso, e os
 * casos de uso entram nas rotas. É injeção de dependência feita à mão, sem framework:
 * simples de ler e fácil de trocar peças nos testes.
 */
export function createContainer({ env, prisma, gateway, clock = systemClock }: ContainerDeps) {
  const users = new PrismaUserRepository(prisma);
  const products = new PrismaProductRepository(prisma);
  const orders = new PrismaOrderRepository(prisma);
  const payments = new PrismaPaymentRepository(prisma);
  const hasher = new Argon2PasswordHasher();
  const paymentGateway = gateway ?? createPaymentGateway(env);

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
      createOrder: new CreateOrder({
        orders,
        payments,
        products,
        gateway: paymentGateway,
        clock,
        pixExpirationMinutes: env.PIX_EXPIRATION_MINUTES,
      }),
      getOrder: new GetOrder({ orders, payments, clock }),
      listOrders: new ListOrders(orders),
      simulatePayment: new SimulatePayment({
        orders,
        payments,
        gateway: paymentGateway,
        clock,
        enabled: env.PAYMENT_SIMULATION_ENABLED,
      }),
      expireOverduePayments: new ExpireOverduePayments({ payments, clock }),
    },
  };
}

export type Container = ReturnType<typeof createContainer>;
