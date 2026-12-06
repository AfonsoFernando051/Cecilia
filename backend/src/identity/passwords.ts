import { Injectable } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { newSecret } from './secrets';

/** Parâmetros mínimos do OWASP para Argon2id, o algoritmo padrão da biblioteca. */
const ARGON2 = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

@Injectable()
export class Passwords {
  /** Hash de um segredo que ninguém conhece, usado quando a conta não existe. */
  private readonly decoy = hash(newSecret(), ARGON2);

  hash(password: string): Promise<string> {
    return hash(password, ARGON2);
  }

  /** Sem conta, faz o mesmo trabalho: o tempo de resposta não revela se ela existe. */
  async matches(password: string, storedHash: string | undefined): Promise<boolean> {
    const matched = await verify(storedHash ?? (await this.decoy), password);
    return matched && storedHash !== undefined;
  }
}
