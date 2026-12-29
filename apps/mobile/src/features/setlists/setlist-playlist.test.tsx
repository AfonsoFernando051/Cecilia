import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { Screen } from '../../ui/screen';
import { SetlistSection } from './setlist-section';

const { events } = MOCK_IDS;

/** Um rascunho vazio, e uma playlist com as músicas dadas (ou nenhuma). */
async function prepare(mock: MockApiClient, event: string, songIds: string[] = ['song-presence']) {
  const target = await mock.client.setlists.get(event);
  await mock.client.setlists.saveDraft(event, { items: [] }, target.draftVersion);
  const playlist = await mock.client.playlists.create({ name: 'Ensaio de sábado' });
  if (songIds.length > 0) {
    await mock.client.playlists.save(playlist.id, { name: playlist.name, songIds, revision: 1 });
  }
  return playlist.id;
}

const titles = () => screen.getAllByTestId('setlist-title').map((node) => node.props.children);

describe('SetlistSection with a playlist (BR34)', () => {
  it('fills an empty repertoire with the songs of a playlist, as a draft to save', async () => {
    await renderApp(
      <Screen title="Evento">
        <SetlistSection eventId={events.rehearsal} eventType="rehearsal" date="2026-12-03" />
      </Screen>,
      { setup: (mock) => prepare(mock, events.rehearsal, ['song-presence', 'song-morning-light']) },
    );

    await fireEvent.press(await screen.findByRole('button', { name: 'Usar uma playlist' }));
    await fireEvent.press(await screen.findByRole('button', { name: /Ensaio de sábado/ }));

    expect(await screen.findByText('Repertório copiado para o rascunho.')).toBeTruthy();
    await waitFor(() => expect(titles()).toEqual(['Presença', 'Luz da Manhã']));
    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toBeEnabled();
  });

  it('is not offered in a Mass, which asks for moments', async () => {
    await renderApp(
      <SetlistSection eventId={events.nextSundayMass} eventType="mass" date="2026-12-13" />,
      { setup: (mock) => prepare(mock, events.nextSundayMass) },
    );

    await screen.findByRole('button', { name: 'Salvar rascunho' });
    expect(screen.queryByRole('button', { name: 'Usar uma playlist' })).toBeNull();
  });

  it('is not offered once the repertoire has songs', async () => {
    await renderApp(
      <SetlistSection eventId={events.sundayMass} eventType="rehearsal" date="2026-12-06" />,
    );

    await screen.findByText('Luz da Manhã');
    expect(screen.queryByRole('button', { name: 'Usar uma playlist' })).toBeNull();
  });

  it('says so when the account has no playlist with songs', async () => {
    await renderApp(
      <SetlistSection eventId={events.rehearsal} eventType="rehearsal" date="2026-12-03" />,
      { setup: (mock) => prepare(mock, events.rehearsal, []) },
    );

    await fireEvent.press(await screen.findByRole('button', { name: 'Usar uma playlist' }));

    expect(await screen.findByText('Você ainda não tem playlists com músicas.')).toBeTruthy();
  });

  it('applies the playlist the event was created with, once, without asking', async () => {
    let playlistId = '';
    const Section = () => (
      <SetlistSection
        eventId={events.rehearsal}
        eventType="rehearsal"
        date="2026-12-03"
        playlistId={playlistId}
      />
    );
    await renderApp(<Section />, {
      setup: async (mock) => {
        playlistId = await prepare(mock, events.rehearsal, ['song-presence']);
      },
    });

    await waitFor(() => expect(titles()).toEqual(['Presença']));
    expect(screen.queryByRole('button', { name: 'Usar uma playlist' })).toBeNull();
  });

  it('does not apply a playlist to a Mass, and says why', async () => {
    let playlistId = '';
    const Section = () => (
      <SetlistSection
        eventId={events.nextSundayMass}
        eventType="mass"
        date="2026-12-13"
        playlistId={playlistId}
      />
    );
    await renderApp(<Section />, {
      setup: async (mock) => {
        playlistId = await prepare(mock, events.nextSundayMass);
      },
    });

    expect(
      await screen.findByText(
        /Missa, retiro e casamento pedem momentos: use ensaio, louvor e adoração/,
      ),
    ).toBeTruthy();
    expect(screen.queryAllByTestId('setlist-title')).toHaveLength(0);
  });
});
