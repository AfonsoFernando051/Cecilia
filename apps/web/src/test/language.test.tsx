import { MOCK_IDS } from '@missa/api-client/mock';
import { pseudoMessages, ptBR } from '@missa/i18n';
import { waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { CalendarScreen } from '../features/calendar/calendar-screen';
import { LibraryScreen } from '../features/catalog/library-screen';
import { SongScreen } from '../features/catalog/song-screen';
import { ChordEditorScreen } from '../features/chord-editor/editor-screen';
import { EventScreen } from '../features/events/event-screen';
import { EventsScreen } from '../features/events/events-screen';
import { MinistryScreen } from '../features/ministries/ministry-screen';
import { ModerationCaseScreen } from '../features/moderation/moderation-case-screen';
import { SupportScreen } from '../features/support/support-screen';
import { SignInScreen } from '../features/auth/auth-screens';
import { EventFormScreen } from '../features/events/event-form-screen';
import { renderApp } from './render-app';

const { events, ministries, songs, users } = MOCK_IDS;
const messages = pseudoMessages(ptBR);

const SCREENS: ReadonlyArray<[string, ReactElement, string, string?]> = [
  ['library', <LibraryScreen key="library" />, messages.moments.entrance],
  ['song', <SongScreen key="song" songId={songs.morningLight} />, messages.moments.entrance],
  ['new song', <ChordEditorScreen key="editor" />, messages.themes.holy_spirit],
  ['events', <EventsScreen key="events" />, messages.eventTypes.rehearsal],
  ['event', <EventScreen key="event" eventId={events.sundayMass} />, messages.eventTypes.mass],
  [
    'ministry',
    <MinistryScreen key="ministry" ministryId={ministries.parish} />,
    messages.capabilities.manage_events,
  ],
  [
    'moderation case',
    <ModerationCaseScreen key="case" songId={songs.pending} />,
    messages.songStatuses.pending,
    users.carla,
  ],
  ['support', <SupportScreen key="support" />, messages.support.partner.copy],
  ['calendar', <CalendarScreen key="calendar" />, messages.liturgicalColors.purple],
  ['sign in', <SignInScreen key="sign-in" />, messages.auth.demoRoles['user-ana']],
  ['new event', <EventFormScreen key="new-event" />, messages.events.locationHint],
];

describe('the interface in another language', () => {
  it.each(SCREENS)('takes shared texts from the catalog: %s', async (...row) => {
    const [, ui, expected, userId = users.ana] = row;

    await renderApp(ui, { messages, userId });

    // Parte dos textos vai em atributos, como o nome de cada dia do calendário.
    await waitFor(
      () => expect(document.body.innerHTML.toLowerCase()).toContain(expected.toLowerCase()),
      { timeout: 12_000 },
    );
  });
});
