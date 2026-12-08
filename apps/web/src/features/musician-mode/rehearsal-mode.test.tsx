import { MOCK_IDS } from '@missa/api-client/mock';
import type { EventType } from '@missa/domain';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { publishWithReferences, SPOTIFY, YOUTUBE } from '../../test/rehearsal-setlist';
import { SongScreen } from '../catalog/song-screen';
import { MusicianScreen } from './musician-screen';

const OPEN_ANY = /^Abrir no /;
const title = (name: string) => screen.findByRole('heading', { level: 1, name });
const toggle = () => screen.getByRole('checkbox', { name: 'Modo ensaio' }) as HTMLInputElement;
const action = () => screen.queryByRole('button', { name: OPEN_ANY });

async function open(type: EventType = 'mass') {
  const user = userEvent.setup();
  let eventId = '';
  // O ID do retiro só existe depois do `setup`; a tela o recebe por uma função.
  function Reading() {
    return <MusicianScreen eventId={eventId} />;
  }
  await renderApp(<Reading />, {
    setup: async (mock) => {
      eventId = await publishWithReferences(mock, type);
    },
  });
  await title('Luz da Manhã');
  return user;
}

function browserTab() {
  const tab = { opener: null, location: { replace: vi.fn() } };
  vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
  return tab;
}

const goOffline = (offline: boolean) =>
  act(() => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(!offline);
    window.dispatchEvent(new Event(offline ? 'offline' : 'online'));
  });

describe('rehearsal mode', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each<EventType>(['mass', 'rehearsal', 'retreat'])(
    'shows the reference of a %s setlist only while it is on',
    async (type) => {
      const user = await open(type);
      expect(toggle().checked).toBe(false);
      expect(action()).toBeNull();

      await user.click(toggle());
      expect(screen.getByRole('button', { name: 'Abrir no YouTube' })).toBeTruthy();

      await user.click(toggle());
      expect(action()).toBeNull();
    },
  );

  it('keeps the current song when turned on and follows the song while moving', async () => {
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    await user.click(toggle());
    expect(await title('Perdão, Senhor (exemplo)')).toBeTruthy();
    expect(action()).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    expect(toggle().checked).toBe(true);
    expect(screen.getByRole('button', { name: 'Abrir no Spotify' })).toBeTruthy();

    await user.click(toggle());
    expect(screen.getByText('3 de 3')).toBeTruthy();
  });

  it('opens the link of the song on screen', async () => {
    const tab = browserTab();
    const user = await open();
    await user.click(toggle());

    await user.click(screen.getByRole('button', { name: 'Abrir no YouTube' }));
    expect(tab.location.replace).toHaveBeenLastCalledWith(YOUTUBE);

    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    await user.click(screen.getByRole('button', { name: 'Abrir no Spotify' }));
    expect(tab.location.replace).toHaveBeenLastCalledWith(SPOTIFY);
  });

  it('explains a failure to open and keeps the sheet usable', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    const user = await open();
    await user.click(toggle());

    await user.click(screen.getByRole('button', { name: 'Abrir no YouTube' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não foi possível abrir o YouTube. Tente de novo.',
    );
    expect(screen.getByText('D/F#')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('blocks the action without network and keeps the reading and the navigation', async () => {
    const user = await open();
    await user.click(toggle());

    goOffline(true);

    expect(screen.getByRole('button', { name: 'Abrir no YouTube' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.getByText('A mídia precisa de internet.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    expect(await title('Perdão, Senhor (exemplo)')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Anterior' }));

    goOffline(false);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Abrir no YouTube' })).toHaveProperty(
        'disabled',
        false,
      ),
    );
    expect(screen.queryByText('A mídia precisa de internet.')).toBeNull();
  });

  it('keeps the action when only the controls are hidden', async () => {
    const user = await open();
    await user.click(toggle());

    await user.click(screen.getByRole('button', { name: 'Modo foco' }));

    expect(screen.getByRole('button', { name: 'Abrir no YouTube' })).toBeTruthy();
  });

  it('is not offered when reading the song in the library', async () => {
    await renderApp(<SongScreen songId={MOCK_IDS.songs.morningLight} />, {
      setup: (mock) => publishWithReferences(mock, 'mass'),
    });

    await title('Luz da Manhã');
    expect(action()).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'Modo ensaio' })).toBeNull();
  });
});
