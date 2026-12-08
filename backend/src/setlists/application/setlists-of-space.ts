/** Os eventos de um ministério, vistos por quem guarda os repertórios deles. */
export interface EventsOfMinistry {
  idsOf(ministryId: string): Promise<readonly string[]>;
}

export interface SetlistErasure {
  /** Apaga rascunhos e revisões dos repertórios desses eventos. */
  eraseOf(eventIds: readonly string[]): Promise<void>;
}

/** Os repertórios de um espaço pessoal que deixa de existir (ADR-028). */
export class SetlistsOfSpace {
  constructor(
    private readonly setlists: SetlistErasure,
    private readonly events: EventsOfMinistry,
  ) {}

  async erase(spaceId: string): Promise<void> {
    await this.setlists.eraseOf(await this.events.idsOf(spaceId));
  }
}
