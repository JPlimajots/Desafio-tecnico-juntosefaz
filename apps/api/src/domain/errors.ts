/**
 * Erros de domínio/aplicação. Não conhecem HTTP: o error handler traduz cada
 * código para um status. Assim os casos de uso continuam independentes do Fastify.
 */
export type AppErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INSUFFICIENT_STOCK'
  | 'PAYMENT_GATEWAY_ERROR'
  | 'SIMULATION_DISABLED';

export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super('NOT_FOUND', `${resource} não encontrado`);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Não autenticado') {
    super('UNAUTHORIZED', message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, details?: unknown) {
    super('CONFLICT', message, details);
  }
}

export class BusinessRuleError extends AppError {
  constructor(message: string, details?: unknown) {
    super('VALIDATION_ERROR', message, details);
  }
}

export class InsufficientStockError extends AppError {
  constructor(product: { productId: string; productName: string }) {
    super('INSUFFICIENT_STOCK', `Estoque insuficiente para "${product.productName}"`, product);
  }
}

export class SimulationDisabledError extends AppError {
  constructor() {
    super('SIMULATION_DISABLED', 'A simulação de pagamento está desativada neste ambiente');
  }
}
