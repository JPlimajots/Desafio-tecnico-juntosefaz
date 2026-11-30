import { UnauthorizedError } from '../../../domain/errors.js';
import type { UserRepository } from '../../ports/user-repository.js';

export class GetCurrentUser {
  constructor(private readonly users: UserRepository) {}

  async execute(userId: string) {
    const user = await this.users.findById(userId);
    // O token pode ser válido e o usuário não existir mais: tratamos como não autenticado.
    if (!user) throw new UnauthorizedError();
    return { id: user.id, name: user.name, email: user.email };
  }
}
