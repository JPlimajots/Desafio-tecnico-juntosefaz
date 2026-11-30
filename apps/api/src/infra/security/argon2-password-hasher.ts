import argon2 from 'argon2';
import type { PasswordHasher } from '../../application/ports/password-hasher.js';

/**
 * argon2id: algoritmo vencedor da Password Hashing Competition e recomendado pela OWASP.
 * Ele gera um "salt" aleatório por senha e guarda os parâmetros dentro do próprio hash.
 */
export class Argon2PasswordHasher implements PasswordHasher {
  hash(plain: string): Promise<string> {
    return argon2.hash(plain, { type: argon2.argon2id });
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }
}
