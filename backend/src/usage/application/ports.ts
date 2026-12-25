/**
 * O que cada módulo conta sobre si, só com identificadores e datas: nomes, títulos, locais e
 * músicas não saem de lá (BR57). Os instantes são ISO 8601, em UTC.
 */

export interface AccountActivity {
  /** As contas que existem, sem as excluídas, e quando cada uma foi criada, se há registro. */
  signUps(): Promise<ReadonlyArray<{ accountId: string; at: string | null }>>;
  /** Quem administra, modera ou está na lista de testes: o que fazem não conta como uso. */
  teamAccountIds(): Promise<ReadonlySet<string>>;
}

export interface MinistryActivity {
  /** Quem participa hoje de cada ministério de grupo; o espaço pessoal fica fora. */
  groupMembers(): Promise<ReadonlyArray<{ ministryId: string; accountId: string }>>;
  /** Links de convite gerados. */
  invitations(): Promise<ReadonlyArray<{ accountId: string; at: string }>>;
  /** Quem entrou num ministério que não criou. */
  entries(): Promise<ReadonlyArray<{ accountId: string; at: string }>>;
  /** Desde quando as entradas têm data; `null` se nenhuma tem. */
  entriesKnownSince(): Promise<string | null>;
}

export interface EventActivity {
  /** Eventos criados. Uma repetição, ou um evento de várias datas, conta uma vez. */
  creations(): Promise<ReadonlyArray<{ accountId: string; at: string }>>;
  /** O ministério de cada evento pedido. */
  ministriesOf(eventIds: readonly string[]): Promise<ReadonlyMap<string, string>>;
}

export interface SetlistActivity {
  publications(): Promise<ReadonlyArray<{ eventId: string; accountId: string; at: string }>>;
}

export interface UsageSources {
  readonly accounts: AccountActivity;
  readonly ministries: MinistryActivity;
  readonly events: EventActivity;
  readonly setlists: SetlistActivity;
}
