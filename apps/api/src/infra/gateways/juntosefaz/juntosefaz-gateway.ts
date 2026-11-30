import { z } from 'zod';
import type {
  CreatePixPaymentInput,
  CreatePixPaymentResult,
  GatewayStatusResult,
  PaymentGateway,
  SimulationAction,
} from '../../../application/ports/payment-gateway.js';
import { PaymentGatewayError } from '../../../application/errors.js';
import { centsToDecimal } from '../../../domain/money.js';
import type { PaymentStatus } from '../../../domain/payment-status.js';
import { mapJuntosSeFazStatus } from './juntosefaz-status.js';

export interface JuntosSeFazConfig {
  baseUrl: string;
  token: string;
  timeoutMs: number;
  /** Injetável para os testes não dependerem da rede. */
  fetch?: typeof fetch;
}

// Validamos a resposta do gateway em vez de confiar nela: se o formato mudar,
// falhamos com um erro claro em vez de gravar dados quebrados no banco.
const createResponseSchema = z.looseObject({
  id: z.string().min(1),
  status: z.string().min(1),
  pix_code: z.string().min(1),
});

const actionResponseSchema = z.looseObject({
  id: z.string().min(1),
  status: z.string().min(1),
});

const errorResponseSchema = z.looseObject({ error: z.string() });

/**
 * Adaptador da Juntos Se Faz (sandbox). Traduz a nossa porta PaymentGateway para a API
 * REST deles e traduz as falhas para PaymentGatewayError.
 * Doc: https://www.juntosefaz.com.br/gateway/docs
 */
export class JuntosSeFazGateway implements PaymentGateway {
  readonly name = 'JUNTOSEFAZ' as const;
  private readonly fetchFn: typeof fetch;
  private readonly baseUrl: string;

  constructor(private readonly config: JuntosSeFazConfig) {
    this.fetchFn = config.fetch ?? globalThis.fetch;
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
  }

  async createPixPayment(input: CreatePixPaymentInput): Promise<CreatePixPaymentResult> {
    const body = await this.request('/payments', {
      amount: centsToDecimal(input.amountCents),
      currency: 'BRL',
      method: 'pix',
      reference: input.reference,
    });

    const parsed = createResponseSchema.safeParse(body);
    if (!parsed.success) {
      throw new PaymentGatewayError('Resposta inesperada do gateway de pagamento', false, {
        cause: 'Resposta de criação sem id, status ou pix_code',
      });
    }

    return {
      gatewayPaymentId: parsed.data.id,
      status: this.toDomainStatus(parsed.data.status),
      pixCode: parsed.data.pix_code,
      raw: body,
    };
  }

  async simulate(gatewayPaymentId: string, action: SimulationAction): Promise<GatewayStatusResult> {
    const body = await this.request(
      `/payments/${encodeURIComponent(gatewayPaymentId)}/${action}`,
      { reason: `Simulação (${action}) pela loja` },
    );

    const parsed = actionResponseSchema.safeParse(body);
    if (!parsed.success) {
      throw new PaymentGatewayError('Resposta inesperada do gateway de pagamento', false, {
        cause: `Resposta da ação ${action} sem id ou status`,
      });
    }

    return {
      status: this.toDomainStatus(parsed.data.status),
      gatewayStatus: parsed.data.status,
      raw: body,
    };
  }

  private toDomainStatus(gatewayStatus: string): PaymentStatus {
    const status = mapJuntosSeFazStatus(gatewayStatus);
    if (!status) {
      throw new PaymentGatewayError('Status desconhecido retornado pelo gateway', false, {
        gatewayError: gatewayStatus,
      });
    }
    return status;
  }

  private async request(path: string, payload: unknown): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetchFn(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
    } catch (error) {
      const isTimeout = error instanceof Error && error.name === 'TimeoutError';
      throw new PaymentGatewayError(
        isTimeout
          ? 'O gateway de pagamento demorou demais para responder'
          : 'Não foi possível conectar ao gateway de pagamento',
        true,
        { cause: error instanceof Error ? error.message : String(error) },
      );
    }

    const body: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      throw this.toError(response.status, body);
    }
    return body;
  }

  private toError(httpStatus: number, body: unknown): PaymentGatewayError {
    const gatewayError = errorResponseSchema.safeParse(body).data?.error;
    const context = { httpStatus, gatewayError };

    if (httpStatus === 401 || httpStatus === 403) {
      return new PaymentGatewayError(
        'Falha de autenticação com o gateway de pagamento',
        false,
        context,
      );
    }
    if (httpStatus === 429) {
      return new PaymentGatewayError(
        'Gateway de pagamento sobrecarregado. Tente novamente em instantes.',
        true,
        context,
      );
    }
    if (httpStatus >= 500) {
      return new PaymentGatewayError('Gateway de pagamento indisponível', true, context);
    }
    return new PaymentGatewayError('O gateway de pagamento recusou a requisição', false, context);
  }
}
