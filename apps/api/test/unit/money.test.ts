import { describe, expect, it } from 'vitest';
import { centsToDecimal, decimalToCents } from '../../src/domain/money.js';

describe('money', () => {
  it('converte centavos para reais', () => {
    expect(centsToDecimal(3990)).toBe(39.9);
    expect(centsToDecimal(129_900)).toBe(1299);
    expect(centsToDecimal(0)).toBe(0);
  });

  it('converte reais para centavos absorvendo imprecisão de ponto flutuante', () => {
    expect(decimalToCents(0.1 + 0.2)).toBe(30);
    expect(decimalToCents(39.9)).toBe(3990);
  });

  it('rejeita valores inválidos', () => {
    expect(() => centsToDecimal(-1)).toThrow(RangeError);
    expect(() => centsToDecimal(10.5)).toThrow(RangeError);
    expect(() => decimalToCents(Number.NaN)).toThrow(RangeError);
  });
});
