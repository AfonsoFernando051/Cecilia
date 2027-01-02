/**
 * Liga a porta `OccurrenceSetlists` ao módulo de repertórios, que importa este: a composição
 * fornece o adaptador sem ciclo entre os módulos (ADR-043).
 */
export const OCCURRENCE_SETLISTS = Symbol('OccurrenceSetlists');

/** Liga a porta `RehearsalSetlists` ao módulo de repertórios (BR77, ADR-059). */
export const REHEARSAL_SETLISTS = Symbol('RehearsalSetlists');

/** Liga as portas `OccurrenceRosters` e `EventRosters` ao módulo da escala, que também importa este (ADR-054). */
export const OCCURRENCE_ROSTERS = Symbol('OccurrenceRosters');
