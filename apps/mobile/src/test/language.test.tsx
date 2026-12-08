import { MOCK_IDS } from '@missa/api-client/mock';
import { pseudoMessages, ptBR } from '@missa/i18n';
import { screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { CalendarScreen } from '../features/calendar/calendar-screen';
import { ChordEditorScreen } from '../features/chord-editor/editor-screen';
import { EventScreen } from '../features/events/event-screen';
import { EventsScreen } from '../features/events/events-screen';
import { MinistryScreen } from '../features/ministry/ministry-screen';
import { ModerationCaseScreen } from '../features/moderation/moderation-case-screen';
import { PlansScreen } from '../features/plans/plans-screen';
import { LibraryScreen } from '../features/songs/library-screen';
import { SongScreen } from '../features/songs/song-screen';
import { renderApp } from './render-app';

const { events, songs, users } = MOCK_IDS;
const messages = pseudoMessages(ptBR);

const SCREENS: ReadonlyArray<[string, ReactElement, string, string?]> = [
  ['library', <LibraryScreen key="library" />, messages.moments.entrance],
  ['song', <SongScreen key="song" songId={songs.morningLight} />, messages.moments.entrance],
  ['new song', <ChordEditorScreen key="editor" />, messages.moments.communion],
  ['events', <EventsScreen key="events" />, messages.eventTypes.rehearsal],
  ['event', <EventScreen key="event" eventId={events.sundayMass} />, messages.moments.entrance],
  ['ministry', <MinistryScreen key="ministry" />, messages.capabilities.manage_events],
  [
    'moderation case',
    <ModerationCaseScreen key="case" songId={songs.pending} />,
    messages.songStatuses.pending,
    users.carla,
  ],
  ['plans', <PlansScreen key="plans" />, messages.entitlements.offline],
  ['calendar', <CalendarScreen key="calendar" />, messages.liturgicalColors.purple],
];

describe('the interface in another language', () => {
  it.each(SCREENS)('takes the words of the domain from the catalog: %s', async (...row) => {
    const [, ui, expected, userId = users.ana] = row;

    await renderApp(ui, { messages, userId });

    // Parte dos textos vai em nomes acessíveis, como o de cada dia do calendário.
    await waitFor(
      () => expect(JSON.stringify(screen.toJSON()).toLowerCase()).toContain(expected.toLowerCase()),
      { timeout: 12_000 },
    );
  });
});
