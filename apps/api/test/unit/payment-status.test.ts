import { describe, expect, it } from 'vitest';
import {
  decideTransition,
  isFinal,
  PAYMENT_STATUSES,
  releasesStock,
} from '../../src/domain/payment-status.js';

describe('decideTransition', () => {
  it.each([
    ['PENDING', 'PAID'],
    ['PENDING', 'EXPIRED'],
    ['PENDING', 'CANCELED'],
    ['PENDING', 'FAILED'],
    ['PAID', 'REFUNDED'],
  ] as const)('aplica %s → %s', (from, to) => {
    expect(decideTransition(from, to)).toEqual({ kind: 'apply', from, to });
  });

  it('ignora o mesmo status repetido (idempotência)', () => {
    expect(decideTransition('PAID', 'PAID')).toEqual({ kind: 'noop', reason: 'SAME_STATUS' });
  });

  it('rejeita aviso fora de ordem, como PENDING depois de PAID', () => {
    expect(decideTransition('PAID', 'PENDING')).toMatchObject({ kind: 'reject' });
  });

  it('não deixa um pagamento expirado virar pago', () => {
    expect(decideTransition('EXPIRED', 'PAID')).toMatchObject({ kind: 'reject' });
  });

  it('nenhum status final aceita transições', () => {
    for (const from of PAYMENT_STATUSES.filter(isFinal)) {
      for (const to of PAYMENT_STATUSES.filter((s) => s !== from)) {
        expect(decideTransition(from, to).kind).toBe('reject');
      }
    }
  });
});

describe('isFinal e releasesStock', () => {
  it('PENDING e PAID não são finais', () => {
    expect(isFinal('PENDING')).toBe(false);
    expect(isFinal('PAID')).toBe(false);
    expect(isFinal('EXPIRED')).toBe(true);
  });

  it('só expiração, cancelamento e falha devolvem estoque', () => {
    expect(PAYMENT_STATUSES.filter(releasesStock)).toEqual(['EXPIRED', 'CANCELED', 'FAILED']);
  });
});
