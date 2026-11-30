import { AppError } from '../domain/errors.js';

export interface GatewayErrorContext {
  httpStatus?: number;
  gatewayError?: string;
  cause?: string;
}

/**
 * Falha ao falar com o gateway. "retryable" indica se tentar de novo pode resolver
 * (timeout, 5xx, limite de requisições) ou não (credencial inválida, dados recusados).
 * A mensagem é segura para mostrar ao usuário. O contexto técnico fica em "context",
 * que vai para o log e nunca para a resposta HTTP.
 */
export class PaymentGatewayError extends AppError {
  constructor(
    message: string,
    public readonly retryable: boolean,
    public readonly context: GatewayErrorContext = {},
  ) {
    super('PAYMENT_GATEWAY_ERROR', message);
  }
}
