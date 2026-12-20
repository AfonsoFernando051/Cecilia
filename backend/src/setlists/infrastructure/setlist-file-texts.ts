import { shapeKey } from '@missa/chords';
import type { MinistryEvent, SetlistItem } from '@missa/domain';
import { interfaceMessages } from '@missa/i18n';
import type { SetlistExportItem } from '../application/setlist-export';
import { printable } from './sheet-rows';

/** O que o PDF e os slides do repertório escrevem do mesmo jeito. */
const t = interfaceMessages.setlistFile;

export function exportStatus(revision: number | null): string {
  return revision === null ? t.draft : t.published(revision);
}

export function eventSchedule(event: MinistryEvent): string {
  const date = new Intl.DateTimeFormat(interfaceMessages.locale, {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: event.timezone,
  }).format(new Date(event.startsAt));
  const end = event.endDate?.split('-').reverse().join('/');
  return end ? t.period(date, end, event.endTime) : date;
}

export function itemLabel(item: SetlistItem, number: number): string {
  const moment = item.momentName ?? (item.moment && interfaceMessages.moments[item.moment]);
  return moment ? `${number}. ${moment}` : t.songNumber(number);
}

export function keyLine({ item, key, usesOriginalKey }: SetlistExportItem): string | null {
  if (!key) return null;
  if (item.capo && !usesOriginalKey)
    return printable(interfaceMessages.capo.summary(key, item.capo, shapeKey(key, item.capo)));
  return usesOriginalKey ? t.originalKey(printable(key)) : t.eventKey(printable(key));
}
