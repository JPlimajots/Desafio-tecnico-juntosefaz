import { describe, expect, it } from 'vitest';
import { isValidCpf, normalizeCpf } from '../../src/domain/cpf.js';

describe('CPF', () => {
  it('aceita CPFs válidos, com ou sem máscara', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('52998224725')).toBe(true);
  });

  it('recusa dígito verificador errado, tamanho errado e sequências repetidas', () => {
    expect(isValidCpf('529.982.247-26')).toBe(false);
    expect(isValidCpf('1234567890')).toBe(false);
    expect(isValidCpf('111.111.111-11')).toBe(false);
  });

  it('normaliza removendo tudo que não é dígito', () => {
    expect(normalizeCpf(' 529.982.247-25 ')).toBe('52998224725');
  });
});
