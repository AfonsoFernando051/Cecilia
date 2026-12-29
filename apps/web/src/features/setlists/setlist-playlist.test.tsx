import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { SetlistSection } from './setlist-section';

const { events } = MOCK_IDS;

/** Um rascunho vazio, e uma playlist com duas músicas (ou nenhuma). */
async function prepare(mock: MockApiClient, event: string, songIds: string[] = ['song-presence']) {
  const target = await mock.client.setlists.get(event);
  await mock.client.setlists.saveDraft(event, { items: [] }, target.draftVersion);
  const playlist = await mock.client.playlists.create({ name: 'Ensaio de sábado' });
  if (songIds.length > 0) {
    await mock.client.playlists.save(playlist.id, { name: playlist.name, songIds, revision: 1 });
  }
  return playlist.id;
}

const titlesOf = async () => {
  const list = await screen.findByRole('list', { name: 'Repertório' });
  return within(list)
    .getAllByRole('heading', { level: 3 })
    .map((h) => h.textContent);
};

describe('SetlistSection with a playlist (BR34)', () => {
  it('fills an empty repertoire with the songs of a playlist, as a draft to save', async () => {
    const user = userEvent.setup();
    await renderApp(
      <SetlistSection eventId={events.rehearsal} eventType="rehearsal" date="2026-12-03" />,
      { setup: (mock) => prepare(mock, events.rehearsal, ['song-presence', 'song-morning-light']) },
    );

    await user.click(await screen.findByRole('button', { name: 'Usar uma playlist' }));
    const dialog = screen.getByRole('dialog', { name: 'Usar uma playlist' });
    await user.click(await within(dialog).findByRole('button', { name: /Ensaio de sábado/ }));

    expect(await screen.findByText('Repertório copiado para o rascunho.')).toBeTruthy();
    await waitFor(async () => expect(await titlesOf()).toEqual(['Presença', 'Luz da Manhã']));
    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  it('is not offered in a Mass, which asks for moments', async () => {
    await renderApp(
      <SetlistSection eventId={events.nextSundayMass} eventType="mass" date="2026-12-13" />,
      { setup: (mock) => prepare(mock, events.nextSundayMass) },
    );

    await screen.findByRole('list', { name: 'Repertório' }).catch(() => undefined);
    await screen.findByRole('button', { name: 'Salvar rascunho' });
    expect(screen.queryByRole('button', { name: 'Usar uma playlist' })).toBeNull();
  });

  it('is not offered once the repertoire has songs', async () => {
    await renderApp(
      <SetlistSection eventId={events.sundayMass} eventType="rehearsal" date="2026-12-06" />,
    );

    await screen.findByRole('list', { name: 'Repertório' });
    expect(screen.queryByRole('button', { name: 'Usar uma playlist' })).toBeNull();
  });

  it('says so when the account has no playlist with songs', async () => {
    const user = userEvent.setup();
    await renderApp(
      <SetlistSection eventId={events.rehearsal} eventType="rehearsal" date="2026-12-03" />,
      { setup: (mock) => prepare(mock, events.rehearsal, []) },
    );

    await user.click(await screen.findByRole('button', { name: 'Usar uma playlist' }));

    expect(
      await within(screen.getByRole('dialog')).findByText(
        'Você ainda não tem playlists com músicas.',
      ),
    ).toBeTruthy();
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

    await waitFor(async () => expect(await titlesOf()).toEqual(['Presença']));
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
    expect(screen.queryByRole('list', { name: 'Repertório' })).toBeNull();
  });
});
