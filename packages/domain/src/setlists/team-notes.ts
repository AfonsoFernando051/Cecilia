import { ROSTER_FUNCTIONS, type RosterFunction } from '../rosters/roster';
import type { NoteAudience, SetlistItem, TeamNote } from './types';

/** A quem uma anotação da equipe pode se dirigir, na ordem em que aparecem (BR71). */
export const NOTE_AUDIENCES: readonly [NoteAudience, ...NoteAudience[]] = [
  'everyone',
  ...ROSTER_FUNCTIONS,
];
export const TEAM_NOTE_MAX = 200;

/** Uma linha só, sem espaços sobrando e dentro do limite. */
export const cleanNoteText = (text: string, max: number): string =>
  text.trim().replace(/\s+/g, ' ').slice(0, max).trimEnd();

/** Uma anotação por público, na ordem da lista; o texto vazio a tira. */
export function setTeamNote(
  notes: readonly TeamNote[],
  audience: NoteAudience,
  text: string,
): readonly TeamNote[] {
  const cleaned = cleanNoteText(text, TEAM_NOTE_MAX);
  const byAudience = new Map(notes.map((note) => [note.audience, note]));
  if (cleaned) byAudience.set(audience, { audience, text: cleaned });
  else byAudience.delete(audience);
  return NOTE_AUDIENCES.flatMap((name) => byAudience.get(name) ?? []);
}

export interface ReaderNote extends TeamNote {
  /** Dirigida a uma função que a pessoa tem na escala. */
  readonly highlighted: boolean;
}

/** Todos leem todas; as da função da pessoa vêm primeiro, em destaque. */
export function notesForReader(
  notes: readonly TeamNote[],
  functions: readonly RosterFunction[],
): readonly ReaderNote[] {
  const own = new Set<NoteAudience>(functions);
  const shown = notes.map((note) => ({ ...note, highlighted: own.has(note.audience) }));
  return [...shown.filter((n) => n.highlighted), ...shown.filter((n) => !n.highlighted)];
}

/**
 * O que fica à vista antes da cifra e o que se abre a pedido: as da função da pessoa ou, sem
 * nenhuma, a primeira da lista.
 */
export function foldNotes(
  notes: readonly TeamNote[],
  functions: readonly RosterFunction[],
): { readonly shown: readonly ReaderNote[]; readonly folded: readonly ReaderNote[] } {
  const ordered = notesForReader(notes, functions);
  const own = ordered.filter(({ highlighted }) => highlighted).length;
  const inSight = Math.max(own, 1);
  return { shown: ordered.slice(0, inSight), folded: ordered.slice(inSight) };
}

/**
 * Um app anterior às anotações grava o item sem elas. Isso não é um pedido para apagar: ficam as
 * que estavam no mesmo item, se a música é a mesma. Para apagar, o app manda a lista vazia.
 */
export function keepUnsentNotes(
  sent: readonly SetlistItem[],
  saved: readonly SetlistItem[],
): readonly SetlistItem[] {
  const savedByKey = new Map(saved.map((item) => [item.itemKey, item]));
  return sent.map((item) => {
    const previous = savedByKey.get(item.itemKey);
    if (item.notes || !previous?.notes || previous.songId !== item.songId) return item;
    return { ...item, notes: previous.notes };
  });
}
