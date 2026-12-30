import type { MinistryEvent } from '@missa/domain';
import type { Messages } from '@missa/i18n';
import { formatEventDate, formatEventHours } from '../events/event-time';

const typeAndDate = (event: MinistryEvent, now: Date, t: Messages): string[] => [
  t.eventTypes[event.type],
  formatEventDate(event.startsAt, event.timezone, now, event.endDate, t),
];

/** O que é, quando e onde: o mesmo que o convite mostra a quem o abre (BR62). */
export function eventInvitationMessage(event: MinistryEvent, now: Date, t: Messages): string {
  const hours = formatEventHours(event.startsAt, event.timezone, event.endTime, t);
  return t.eventInvite.message({
    title: event.title,
    when: [...typeAndDate(event, now, t), hours].join(' · '),
    location: event.location.trim(),
  });
}

/** Sem o local nem o horário, que o link do repertório não mostra (BR40). */
export function setlistShareMessage(event: MinistryEvent, now: Date, t: Messages): string {
  return t.setlistShare.message(event.title, typeAndDate(event, now, t).join(' · '));
}
