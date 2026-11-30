import { UnauthorizedError } from '../../../domain/errors.js';
import type { PasswordHasher } from '../../ports/password-hasher.js';
import type { UserRepository } from '../../ports/user-repository.js';

export class AuthenticateUser {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async execute(input: { email: string; password: string }) {
    const user = await this.users.findByEmail(input.email.trim().toLowerCase());

    // Mesma mensagem para e-mail inexistente e senha errada: não revelamos quais e-mails
    // têm conta (evita enumeração de usuários).
    const valid = user ? await this.hasher.verify(user.passwordHash, input.password) : false;
    if (!user || !valid) {
      throw new UnauthorizedError('E-mail ou senha inválidos');
    }

    return { id: user.id, name: user.name, email: user.email };
  }
}
