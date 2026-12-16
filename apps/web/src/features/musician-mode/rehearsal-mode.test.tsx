import type { EventType } from '@missa/domain';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { inChordSheet } from '../../test/chord-sheet-queries';
import { setlistWithLinks, SPOTIFY, YOUTUBE } from '../../test/linked-songs';
import { MusicianScreen } from './musician-screen';

const OPEN_ANY = /^Abrir no /;
const title = (name: string) => screen.findByRole('heading', { level: 1, name });
let user = userEvent.setup();
/** O Modo ensaio fica nos ajustes de leitura, que fecham ao tocar fora deles. */
async function toggle() {
  if (!screen.queryByRole('checkbox', { name: 'Modo ensaio' })) {
    await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
  }
  return screen.getByRole('checkbox', { name: 'Modo ensaio' }) as HTMLInputElement;
}
const action = () => screen.queryByRole('button', { name: OPEN_ANY });

async function open(type: EventType = 'mass') {
  user = userEvent.setup();
  let eventId = '';
  // O ID do retiro só existe depois do `setup`; a tela o recebe por uma função.
  function Reading() {
    return <MusicianScreen eventId={eventId} />;
  }
  await renderApp(<Reading />, {
    setup: async (mock) => {
      eventId = await setlistWithLinks(mock, type);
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
      expect((await toggle()).checked).toBe(false);
      expect(action()).toBeNull();

      await user.click(await toggle());
      expect(screen.getByRole('button', { name: 'Abrir no YouTube' })).toBeTruthy();

      await user.click(await toggle());
      expect(action()).toBeNull();
    },
  );

  it('keeps the current song when turned on and follows the song while moving', async () => {
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    await user.click(await toggle());
    expect(await title('Perdão, Senhor (exemplo)')).toBeTruthy();
    expect(action()).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    expect((await toggle()).checked).toBe(true);
    expect(screen.getByRole('button', { name: 'Abrir no Spotify' })).toBeTruthy();

    await user.click(await toggle());
    expect(screen.getByText('3 de 8')).toBeTruthy();
  });

  it('opens the link of the song on screen', async () => {
    const tab = browserTab();
    const user = await open();
    await user.click(await toggle());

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
    await user.click(await toggle());

    await user.click(screen.getByRole('button', { name: 'Abrir no YouTube' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não foi possível abrir o YouTube. Tente de novo.',
    );
    expect(inChordSheet().getByText('D/F#')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('blocks the action without network and keeps the reading and the navigation', async () => {
    const user = await open();
    await user.click(await toggle());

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
    await user.click(await toggle());

    await user.click(screen.getByRole('button', { name: 'Modo foco' }));

    expect(screen.getByRole('button', { name: 'Abrir no YouTube' })).toBeTruthy();
  });
});
