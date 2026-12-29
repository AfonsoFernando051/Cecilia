import { LITURGICAL_MOMENTS, type LiturgicalMoment } from '../liturgy/types';
import { normalizeSearchText } from '../catalog/search';
import { hasNamedMoments } from '../events/song-scope';
import type { EventType } from '../events/types';
import type { SetlistItem } from './types';

export const MOMENT_NAME_MAX_LENGTH = 60;

export const normalizeMomentName = (name: string) => name.trim().replace(/\s+/g, ' ');

/** "Adoração" e "adoracao" são o mesmo momento. */
export const momentKey = (name: string | null) =>
  name === null ? null : normalizeSearchText(normalizeMomentName(name));

export interface MomentGroup {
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

type MomentNameError = 'moment-name-not-allowed' | 'liturgical-moment-not-allowed' | 'split-moment';

/** Nomes livres são do retiro e do casamento, que não usam os momentos da missa (ADR-025, BR63). */
export function checkMomentNames(
  type: EventType,
  items: readonly SetlistItem[],
): MomentNameError | null {
  if (!hasNamedMoments(type)) {
    return items.some((item) => item.momentName !== null) ? 'moment-name-not-allowed' : null;
  }
  if (items.some((item) => item.moment !== null)) return 'liturgical-moment-not-allowed';
  const names = groupByMoment(items).flatMap((group) => momentKey(group.momentName) ?? []);
  return new Set(names).size === names.length ? null : 'split-moment';
}
