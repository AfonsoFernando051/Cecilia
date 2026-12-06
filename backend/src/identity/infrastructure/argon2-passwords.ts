import { hash, verify } from '@node-rs/argon2';
import type { PasswordHasher } from '../application/ports';
import { NodeSecrets } from './node-secrets';

/** Parâmetros mínimos do OWASP para Argon2id, o algoritmo padrão da biblioteca. */
const ARGON2 = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export class Argon2Passwords implements PasswordHasher {
  /** Hash de um segredo que ninguém conhece, usado quando a conta não existe. */
  private readonly decoy = hash(new NodeSecrets().create(), ARGON2);

  hash(password: string): Promise<string> {
    return hash(password, ARGON2);
  }

  async matches(password: string, storedHash: string | undefined): Promise<boolean> {
    const matched = await verify(storedHash ?? (await this.decoy), password);
    return matched && storedHash !== undefined;
  }
}
