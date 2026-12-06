/** Portas que todos os módulos usam. Os adaptadores ficam em `kernel/infrastructure` e no banco. */

/** Identificadores novos (UUID). */
export interface Ids {
  next(): string;
}

/**
 * Delimita uma transação no caso de uso. Toda consulta feita pelos repositórios durante
 * `work` entra nela, inclusive as de outros módulos; uma exceção desfaz tudo.
 *
 * Chamada dentro de outra transação, junta-se a ela, sem SAVEPOINT: se a de dentro falhar e
 * a de fora capturar a exceção e seguir, o que a de dentro gravou fica. Trabalho disparado
 * sem `await` que continue depois do fim de `work` não está mais na transação.
 */
export interface Transactions {
  run<Result>(work: () => Promise<Result>): Promise<Result>;
}

/** Registro de falhas operacionais, só com o fato: nunca dados pessoais ou segredos. */
export interface ErrorLog {
  error(message: string): void;
}
