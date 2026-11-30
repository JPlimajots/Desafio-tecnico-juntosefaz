import { describe, expect, it } from 'vitest';
import { PaymentGatewayError } from '../../src/application/errors.js';
import { FakeGateway } from '../../src/infra/gateways/fake/fake-gateway.js';

describe('FakeGateway', () => {
  it('cria pagamentos pendentes com código PIX', async () => {
    const gateway = new FakeGateway();
    const payment = await gateway.createPixPayment({ reference: 'pay-1', amountCents: 500 });
    expect(payment.status).toBe('PENDING');
    expect(payment.pixCode).toContain('pay-1');
  });

  it('simula aprovação de um pagamento existente', async () => {
    const gateway = new FakeGateway();
    const { gatewayPaymentId } = await gateway.createPixPayment({
      reference: 'pay-1',
      amountCents: 500,
    });
    await expect(gateway.simulate(gatewayPaymentId, 'approve')).resolves.toMatchObject({
      status: 'PAID',
    });
  });

  it('falha ao simular um pagamento que não existe', async () => {
    await expect(new FakeGateway().simulate('nao-existe', 'approve')).rejects.toBeInstanceOf(
      PaymentGatewayError,
    );
  });

  it('permite agendar uma falha para testar cenários de erro', async () => {
    const gateway = new FakeGateway();
    gateway.failNextCall();
    await expect(
      gateway.createPixPayment({ reference: 'p', amountCents: 1 }),
    ).rejects.toBeInstanceOf(PaymentGatewayError);
    await expect(
      gateway.createPixPayment({ reference: 'p', amountCents: 1 }),
    ).resolves.toBeTruthy();
  });
});
