/** Abstrai o algoritmo de hash de senha (hoje argon2) para os casos de uso. */
export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(hash: string, plain: string): Promise<boolean>;
}
