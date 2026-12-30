import { LITURGICAL_MOMENTS, type LiturgicalMoment } from '../liturgy/types';
import { normalizeSearchText } from '../catalog/search';
import { hasNamedMoments, type MomentsType } from '../events/song-scope';
import type { EventType } from '../events/types';
import type { SetlistDraft, SetlistItem } from './types';

export const MOMENT_NAME_MAX_LENGTH = 60;
/** Momentos de um rascunho, com e sem música. */
export const MAX_DRAFT_MOMENTS = 100;

export const normalizeMomentName = (name: string) => name.trim().replace(/\s+/g, ' ');

/** "Adoração" e "adoracao" são o mesmo momento. */
export const momentKey = (name: string | null) =>
  name === null ? null : normalizeSearchText(normalizeMomentName(name));

/** Os momentos do repertório: os do tipo do evento ou, no ensaio, os escolhidos (BR76). */
export function momentsTypeOf(
  type: EventType,
  { momentsType }: Pick<SetlistDraft, 'momentsType'>,
): MomentsType | null {
  if (type === 'rehearsal') return momentsType ?? null;
  return type === 'mass' || hasNamedMoments(type) ? type : null;
}

const isLiturgicalMoment = (name: string): name is LiturgicalMoment =>
  LITURGICAL_MOMENTS.some((moment) => moment === name);

export const liturgicalMomentsOf = (moments: readonly string[] = []): LiturgicalMoment[] =>
  moments.filter(isLiturgicalMoment);

export interface MomentGroup {
  /** `null`: sem momento. Num ensaio com momentos da missa, o código do momento do rito. */
  readonly momentName: string | null;
  readonly items: readonly SetlistItem[];
}

/** Os trechos do repertório, na ordem, com as músicas seguidas de um mesmo momento. */
export function groupByMoment(items: readonly SetlistItem[]): MomentGroup[] {
  const groups: { momentName: string | null; items: SetlistItem[] }[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && momentKey(last.momentName) === momentKey(item.momentName)) last.items.push(item);
    else groups.push({ momentName: item.momentName, items: [item] });
  }
  return groups;
}

const indexOfMoment = (groups: readonly MomentGroup[], name: string) =>
  groups.findIndex((group) => momentKey(group.momentName) === momentKey(name));

/**
 * Os momentos do rascunho, com os vazios (BR75). Cada vazio vem logo depois do momento que o
 * antecede em `moments`. A ordem das músicas é a dos itens, mesmo que as duas listas discordem.
 */
export function draftMoments(draft: SetlistDraft): MomentGroup[] {
  if (draft.momentsType === 'mass') {
    return groupByMassMoment(draft.items, liturgicalMomentsOf(draft.moments)).map(
      ({ moment, items }) => ({ momentName: moment, items }),
    );
  }
  const groups = groupByMoment(draft.items);
  let previous: string | null = null;
  for (const name of draft.moments ?? []) {
    if (indexOfMoment(groups, name) === -1) {
      const position = previous === null ? 0 : indexOfMoment(groups, previous) + 1;
      groups.splice(position, 0, { momentName: name, items: [] });
    }
    previous = name;
  }
  return groups;
}

/** O rascunho com os momentos dados, na ordem deles. Sem nenhum, volta a ser uma lista livre. */
export function withMoments(
  { momentsType }: Pick<SetlistDraft, 'momentsType'>,
  groups: readonly MomentGroup[],
): SetlistDraft {
  const items = groups.flatMap((group) => group.items);
  const moments = groups.flatMap((group) => group.momentName ?? []);
  if (moments.length === 0) return { items };
  return { items, moments, ...(momentsType ? { momentsType } : {}) };
}

/** Lista todos os momentos, também os que só aparecem nas músicas. */
export const tidyMoments = (draft: SetlistDraft) => withMoments(draft, draftMoments(draft));

/** Os momentos ainda sem música: ficam no rascunho e não são publicados (BR75). */
export const emptyMoments = (draft: SetlistDraft): string[] =>
  draftMoments(draft).flatMap(({ momentName, items }) =>
    momentName !== null && items.length === 0 ? [momentName] : [],
  );

export const hasMoment = (draft: SetlistDraft, name: string) =>
  indexOfMoment(draftMoments(draft), name) !== -1;

/**
 * As músicas gravadas por um cliente que não conhece os momentos vazios, com os que o rascunho já
 * tinha. O momento que perdeu as músicas nesse cliente não volta: nele, a pessoa o viu sumir.
 */
export function keepEmptyMoments(saved: SetlistDraft, items: readonly SetlistItem[]): SetlistDraft {
  const { momentsType } = saved;
  const empty = emptyMoments(saved);
  const moments = (saved.moments ?? []).filter(
    (name) => empty.includes(name) || hasMoment({ items, momentsType }, name),
  );
  return tidyMoments({ items, moments, momentsType });
}

export interface MassMomentGroup {
  /** `null`: as músicas ainda sem momento. */
  readonly moment: LiturgicalMoment | null;
  readonly items: readonly SetlistItem[];
}

/**
 * As músicas da missa sob cada momento, na ordem do rito, e as sem momento no fim. Os momentos
 * esperados aparecem mesmo vazios, para mostrar o que falta escolher.
 */
export function groupByMassMoment(
  items: readonly SetlistItem[],
  expected: readonly LiturgicalMoment[],
): MassMomentGroup[] {
  const groups: MassMomentGroup[] = LITURGICAL_MOMENTS.map((moment) => ({
    moment,
    items: items.filter((item) => item.moment === moment),
  })).filter((group) => group.items.length > 0 || expected.includes(group.moment));
  const loose = items.filter((item) => item.moment === null);
  return loose.length > 0 ? [...groups, { moment: null, items: loose }] : groups;
}

/** Nome mostrado junto da música: o livre do retiro ou o momento da missa. */
export function momentTitle(
  item: {
    readonly moment: SetlistItem['moment'];
    /** Ausente nas cópias offline gravadas antes dos momentos livres. */
    readonly momentName?: string | null;
  },
  /** Nomes dos momentos no idioma da interface. */
  names: Readonly<Record<LiturgicalMoment, string>>,
): string | null {
  return item.momentName ?? (item.moment ? names[item.moment] : null);
}

/** Um momento no modo músico: as músicas dele são seguidas no repertório. */
export interface PlayedMoment {
  readonly moment: LiturgicalMoment | null;
  readonly momentName: string | null;
  /** Índice da primeira música no repertório. */
  readonly start: number;
  readonly length: number;
}

/** Os momentos do que se toca, na ordem publicada; sem momento nenhum, um trecho só (BR82). */
export function playedMoments(
  items: readonly {
    readonly moment: SetlistItem['moment'];
    /** Ausente nas cópias offline gravadas antes dos momentos livres. */
    readonly momentName?: string | null;
  }[],
): PlayedMoment[] {
  return items.reduce<PlayedMoment[]>((played, { moment, momentName = null }, start) => {
    const last = played.at(-1);
    if (last?.moment === moment && momentKey(last.momentName) === momentKey(momentName)) {
      return [...played.slice(0, -1), { ...last, length: last.length + 1 }];
    }
    return [...played, { moment, momentName, start, length: 1 }];
  }, []);
}

type MomentNameError =
  | 'moment-name-not-allowed'
  | 'liturgical-moment-not-allowed'
  | 'split-moment'
  | 'unknown-moment'
  | 'moments-type-not-allowed';

const isUnique = (names: readonly string[]) => new Set(names).size === names.length;

/** Nomes livres são do retiro e do casamento, que não usam os momentos da missa (ADR-025, BR63). */
function checkNamed({ items, moments = [] }: SetlistDraft): MomentNameError | null {
  if (items.some((item) => item.moment !== null)) return 'liturgical-moment-not-allowed';
  const ofSongs = groupByMoment(items).flatMap((group) => momentKey(group.momentName) ?? []);
  const listed = moments.flatMap((name) => momentKey(name) ?? []);
  return isUnique(ofSongs) && isUnique(listed) ? null : 'split-moment';
}

/** Os momentos do repertório servem ao tipo do evento e, no ensaio, ao tipo escolhido (BR76). */
export function checkMomentNames(type: EventType, draft: SetlistDraft): MomentNameError | null {
  const { items, moments = [] } = draft;
  if (draft.momentsType && type !== 'rehearsal') return 'moments-type-not-allowed';
  const chosen = momentsTypeOf(type, draft);
  if (chosen === 'retreat' || chosen === 'wedding') return checkNamed(draft);
  if (items.some((item) => item.momentName !== null)) return 'moment-name-not-allowed';
  if (type !== 'rehearsal' || chosen === null) {
    return moments.length > 0 ? 'moment-name-not-allowed' : null;
  }
  if (!moments.every(isLiturgicalMoment)) return 'unknown-moment';
  return isUnique(moments) ? null : 'split-moment';
}
