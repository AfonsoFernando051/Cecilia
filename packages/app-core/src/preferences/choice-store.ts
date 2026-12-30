/** Onde o aparelho guarda uma escolha de leitura: preferência local, não da conta. */
export interface ChoiceStore<T> {
  /** `null` enquanto a pessoa não escolheu. */
  read(): Promise<T | null>;
  write(choice: T): Promise<void>;
}
