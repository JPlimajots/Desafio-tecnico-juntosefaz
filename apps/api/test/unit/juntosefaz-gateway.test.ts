import { describe, expect, it, vi } from 'vitest';
import { PaymentGatewayError } from '../../src/application/errors.js';
import { JuntosSeFazGateway } from '../../src/infra/gateways/juntosefaz/juntosefaz-gateway.js';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeGateway(fetchMock: typeof fetch) {
  return new JuntosSeFazGateway({
    baseUrl: 'https://gateway.test/api/v1/',
    token: 'token-secreto',
    timeoutMs: 1000,
    fetch: fetchMock,
  });
}

async function captureError(promise: Promise<unknown>): Promise<PaymentGatewayError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(PaymentGatewayError);
    return error as PaymentGatewayError;
  }
  throw new Error('Era esperado um erro');
}

describe('JuntosSeFazGateway.createPixPayment', () => {
  it('envia o pagamento no formato da API e traduz a resposta', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse(201, {
        id: 'payments_abc',
        status: 'pending',
        pix_code: 'SIMULATED_PIX_NOT_PAYABLE_payments_abc',
        simulated: true,
      }),
    );

    const result = await makeGateway(fetchMock).createPixPayment({
      reference: 'pay-123',
      amountCents: 3990,
    });

    expect(result).toMatchObject({
      gatewayPaymentId: 'payments_abc',
      status: 'PENDING',
      pixCode: 'SIMULATED_PIX_NOT_PAYABLE_payments_abc',
    });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://gateway.test/api/v1/payments');
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer token-secreto');
    expect(JSON.parse(init?.body as string)).toEqual({
      amount: 39.9,
      currency: 'BRL',
      method: 'pix',
      reference: 'pay-123',
    });
  });

  it('falha de forma clara quando a resposta não tem pix_code', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse(201, { id: 'payments_abc', status: 'pending' }));

    const error = await captureError(
      makeGateway(fetchMock).createPixPayment({ reference: 'p', amountCents: 100 }),
    );
    expect(error.retryable).toBe(false);
  });

  it('falha quando o gateway devolve um status desconhecido', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse(201, { id: 'x', status: 'weird', pix_code: 'abc' }));

    const error = await captureError(
      makeGateway(fetchMock).createPixPayment({ reference: 'p', amountCents: 100 }),
    );
    expect(error.context.gatewayError).toBe('weird');
  });

  it.each([
    [401, false, 'Falha de autenticação com o gateway de pagamento'],
    [422, false, 'O gateway de pagamento recusou a requisição'],
    [429, true, 'Gateway de pagamento sobrecarregado. Tente novamente em instantes.'],
    [503, true, 'Gateway de pagamento indisponível'],
  ])('HTTP %i vira erro com retryable=%s', async (httpStatus, retryable, message) => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse(httpStatus, { error: 'algum_erro' }));

    const error = await captureError(
      makeGateway(fetchMock).createPixPayment({ reference: 'p', amountCents: 100 }),
    );
    expect(error.retryable).toBe(retryable);
    expect(error.message).toBe(message);
    expect(error.context).toEqual({ httpStatus, gatewayError: 'algum_erro' });
  });

  it('trata timeout como erro temporário', async () => {
    const timeout = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(timeout);

    const error = await captureError(
      makeGateway(fetchMock).createPixPayment({ reference: 'p', amountCents: 100 }),
    );
    expect(error.retryable).toBe(true);
    expect(error.message).toBe('O gateway de pagamento demorou demais para responder');
  });

  it('trata falha de rede como erro temporário', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed'));

    const error = await captureError(
      makeGateway(fetchMock).createPixPayment({ reference: 'p', amountCents: 100 }),
    );
    expect(error.retryable).toBe(true);
    expect(error.message).toBe('Não foi possível conectar ao gateway de pagamento');
  });
});

describe('JuntosSeFazGateway.simulate', () => {
  it('chama a ação no endpoint do pagamento e traduz o status', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse(200, { id: 'payments_abc', status: 'approved' }));

    const result = await makeGateway(fetchMock).simulate('payments_abc', 'approve');

    expect(result).toMatchObject({ status: 'PAID', gatewayStatus: 'approved' });
    expect(fetchMock.mock.calls[0]![0]).toBe(
      'https://gateway.test/api/v1/payments/payments_abc/approve',
    );
  });
});
