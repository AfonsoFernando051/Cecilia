import type { Messages } from '@missa/i18n';
import type { NoticeEvent, ReminderNotice } from '../application/ports';

const WEEKDAY_SUFFIX = /-feira$/;

function partsOf(event: NoticeEvent, locale: string) {
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: event.timezone, ...options }).format(
      event.startsAt,
    );
  const clock = new Intl.DateTimeFormat(locale, {
    timeZone: event.timezone,
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(event.startsAt);
  const hour = Number(clock.find(({ type }) => type === 'hour')?.value);
  const minute = clock.find(({ type }) => type === 'minute')?.value ?? '00';
  return {
    // "sexta", como se diz; o "-feira" alonga a notificação sem dizer mais.
    weekday: format({ weekday: 'long' }).replace(WEEKDAY_SUFFIX, ''),
    date: format({ day: 'numeric', month: 'long' }),
    time: minute === '00' ? `${hour}h` : `${hour}h${minute}`,
  };
}

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** O título e o corpo da notificação, no dia e na hora do fuso do local (BR45). */
export function reminderText(notice: ReminderNotice, t: Messages) {
  const texts = t.server.reminders;
  const { weekday, date, time } = partsOf(notice.event, t.locale);
  const when = texts.when(weekday, date, time);
  if (notice.kind === 'setlist') {
    return { title: texts.setlistTitle, body: texts.setlistBody(notice.event.title, when) };
  }
  if (notice.kind !== 'start') {
    const { title, body } = texts.roster[notice.kind];
    return { title, body: body(notice.event.title, when) };
  }
  return {
    title: texts.startTitle(notice.event.title, notice.leadMinutes),
    body: capitalized(when),
  };
}
