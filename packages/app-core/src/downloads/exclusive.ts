/** Executa uma tarefa por vez, na ordem em que foram pedidas. */
export type Exclusive = <Result>(work: () => Promise<Result>) => Promise<Result>;

/**
 * Serializa as escritas no armazenamento de cópias: a conferência automática, a remoção e a
 * limpeza da conta não se cruzam. Sem isso, uma conferência que termina de instalar depois de
 * a conta sair (RF23) ou de a pessoa remover a cópia a traria de volta.
 */
export function createExclusive(): Exclusive {
  let last: Promise<unknown> = Promise.resolve();
  return (work) => {
    const run = last.then(work);
    // Uma falha é de quem pediu; a fila segue para a próxima tarefa.
    last = run.catch(() => undefined);
    return run;
  };
}
