import { describe, expect, it } from 'vitest';
import { mapJuntosSeFazStatus } from '../../src/infra/gateways/juntosefaz/juntosefaz-status.js';

describe('mapJuntosSeFazStatus', () => {
  it.each([
    ['pending', 'PENDING'],
    ['approved', 'PAID'],
    ['confirmed', 'PAID'],
    ['captured', 'PAID'],
    ['declined', 'FAILED'],
    ['failed', 'FAILED'],
    ['cancelled', 'CANCELED'],
    ['expired', 'EXPIRED'],
    ['refunded', 'REFUNDED'],
  ])('%s → %s', (gatewayStatus, expected) => {
    expect(mapJuntosSeFazStatus(gatewayStatus)).toBe(expected);
  });

  it('ignora maiúsculas e espaços', () => {
    expect(mapJuntosSeFazStatus(' Approved ')).toBe('PAID');
  });

  it('retorna null para status desconhecido', () => {
    expect(mapJuntosSeFazStatus('updated')).toBeNull();
  });
});
