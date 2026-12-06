import type { AccountNameRepository } from './ports';

/** Nomes de exibição para outros módulos, sem expor e-mail ou identificadores externos. */
export class AccountDirectory {
  constructor(private readonly accounts: AccountNameRepository) {}

  displayNames(userIds: readonly string[]): Promise<Map<string, string>> {
    return this.accounts.displayNames(userIds);
  }
}
