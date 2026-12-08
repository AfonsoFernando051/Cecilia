import type { LiturgicalMoment } from '../liturgy/types';
import { normalizeSearchText } from '../catalog/search';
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

/** Nomes livres são do retiro, que não usa os momentos da missa (ADR-025). */
export function checkMomentNames(
  type: EventType,
  items: readonly SetlistItem[],
): MomentNameError | null {
  if (type !== 'retreat') {
    return items.some((item) => item.momentName !== null) ? 'moment-name-not-allowed' : null;
  }
  if (items.some((item) => item.moment !== null)) return 'liturgical-moment-not-allowed';
  const names = groupByMoment(items).flatMap((group) => momentKey(group.momentName) ?? []);
  return new Set(names).size === names.length ? null : 'split-moment';
}
