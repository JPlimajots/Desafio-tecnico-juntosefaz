import { describe, expect, it } from 'vitest';
import { InvalidEnvironmentError, loadEnv } from '../../src/infra/config/env.js';

const base = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/loja',
  JWT_SECRET: 'a'.repeat(32),
  PAYMENT_GATEWAY: 'fake',
};

describe('loadEnv', () => {
  it('aplica os valores padrão', () => {
    const env = loadEnv(base);
    expect(env.PORT).toBe(3333);
    expect(env.PIX_EXPIRATION_MINUTES).toBe(30);
    expect(env.PAYMENT_SIMULATION_ENABLED).toBe(false);
  });

  it('converte booleanos vindos de string', () => {
    expect(
      loadEnv({ ...base, PAYMENT_SIMULATION_ENABLED: 'true' }).PAYMENT_SIMULATION_ENABLED,
    ).toBe(true);
  });

  it('exige o token quando o gateway é a Juntos Se Faz', () => {
    expect(() => loadEnv({ ...base, PAYMENT_GATEWAY: 'juntosefaz' })).toThrow(/JUNTOSEFAZ_TOKEN/);
  });

  it('lista todas as variáveis inválidas de uma vez', () => {
    try {
      loadEnv({ JWT_SECRET: 'curto' });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidEnvironmentError);
      const { issues } = error as InvalidEnvironmentError;
      expect(issues.some((i) => i.startsWith('DATABASE_URL'))).toBe(true);
      expect(issues.some((i) => i.startsWith('JWT_SECRET'))).toBe(true);
    }
  });
});
