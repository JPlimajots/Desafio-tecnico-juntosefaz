import { describe, expect, it } from 'vitest';
import { formatCents, formatCountdown } from './format';

describe('format', () => {
  it('formata centavos como reais', () => {
    // Intl usa espaço não separável entre "R$" e o número.
    expect(formatCents(129_900).replace(/\s/g, ' ')).toBe('R$ 1.299,00');
    expect(formatCents(5).replace(/\s/g, ' ')).toBe('R$ 0,05');
  });

  it('formata a contagem regressiva em mm:ss e nunca fica negativa', () => {
    expect(formatCountdown(754)).toBe('12:34');
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(-10)).toBe('00:00');
  });
});
