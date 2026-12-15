import type { MinistryEvent } from './types';

type AgendaEvent = Pick<MinistryEvent, 'status'>;

interface AgendaPhases<E> {
  /** Em andamento, do início mais antigo ao mais recente. */
  readonly inProgress: readonly E[];
  /** Por vir, do mais próximo ao mais distante. */
  readonly upcoming: readonly E[];
}

export interface HomeAgenda<E> {
  readonly featured: E | null;
  /** Os demais em andamento. */
  readonly ongoing: readonly E[];
  readonly next: readonly E[];
}

/**
 * O que o Início mostra: um evento em destaque, que não se repete nas listas. Entre os que estão
 * em andamento vale o que começou por último, porque um evento de um dia fica assim até ser
 * finalizado (BR18) e um esquecido não deve esconder o de hoje.
 */
export function homeAgenda<E extends AgendaEvent>(
  { inProgress, upcoming }: AgendaPhases<E>,
  limit: number,
): HomeAgenda<E> {
  const scheduled = upcoming.filter((event) => event.status === 'scheduled');
  const current = inProgress.at(-1);
  if (current) {
    return { featured: current, ongoing: inProgress.slice(0, -1), next: scheduled.slice(0, limit) };
  }
  const [first, ...rest] = scheduled;
  return { featured: first ?? null, ongoing: [], next: rest.slice(0, limit) };
}
