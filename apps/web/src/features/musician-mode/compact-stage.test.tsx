import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseCapo } from '../../test/choose-capo';
import { chordDiagramsRegion } from '../../test/chord-sheet-queries';
import { openKeyPanel } from '../../test/open-key-panel';
import { publishTeamNotes } from '../../test/publish-team-notes';
import { renderApp } from '../../test/render-app';
import { MusicianScreen } from './musician-screen';
import { SongMusicianScreen } from './song-musician-screen';

const { events, songs, users } = MOCK_IDS;
const title = () => screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' });
const notes = () =>
  within(screen.getByRole('list', { name: 'Anotações da equipe' }))
    .getAllByRole('listitem')
    .map((note) => note.textContent);

afterEach(() => vi.restoreAllMocks());

/** O leiaute que deixa a cifra perto do topo do palco. */
describe('the compact stage of the musician mode', () => {
  it('keeps the key controls behind one button, out of the way of the sheet', async () => {
    const user = userEvent.setup();
    await renderApp(<MusicianScreen eventId={events.sundayMass} />);
    await title();
    expect(screen.queryByRole('button', { name: 'Subir meio tom' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Capotraste/ })).toBeNull();

    const panel = within(await openKeyPanel(user));

    expect(panel.getByRole('button', { name: 'Subir meio tom' })).toBeTruthy();
    expect(panel.getByRole('button', { name: /^Capotraste/ })).toBeTruthy();
    expect(panel.getByRole('button', { name: /^Dar o tom/ })).toBeTruthy();
    expect(panel.getByRole('button', { name: 'Tom para a minha voz' })).toBeTruthy();
  });

  it('says beside the title which fret the capo is on', async () => {
    const user = userEvent.setup();
    await renderApp(<MusicianScreen eventId={events.sundayMass} />);
    await title();
    expect(screen.queryByText('Capo 2')).toBeNull();
    await openKeyPanel(user);
    await chooseCapo(user, 'Capotraste', 2);

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('group', { name: 'Tom e capotraste' })).toBeNull();
    expect(screen.getByText('Capo 2')).toBeTruthy();
  });

  it('closes the key panel with Escape and gives the focus back to its button', async () => {
    const user = userEvent.setup();
    await renderApp(<MusicianScreen eventId={events.sundayMass} />);
    await title();
    await openKeyPanel(user);

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('group', { name: 'Tom e capotraste' })).toBeNull();
    expect(document.activeElement?.textContent).toMatch(/^Tom/);
  });

  it('keeps the key panel open while a choice is made in the dialog it opened', async () => {
    const user = userEvent.setup();
    await renderApp(<MusicianScreen eventId={events.sundayMass} />);
    await title();
    const panel = within(await openKeyPanel(user));

    await user.click(panel.getByRole('button', { name: /^Capotraste/ }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('group', { name: 'Tom e capotraste' })).toBeTruthy();
  });

  it('shows the note for the person and unfolds the others', async () => {
    const user = userEvent.setup();
    await renderApp(<MusicianScreen eventId={events.sundayMass} />, {
      userId: users.bruno,
      setup: async (context) => {
        await publishTeamNotes(context);
        await context.client.songNotes.save(songs.morningLight, 'nota longa');
      },
    });
    await title();
    expect(notes()).toEqual(['Para você · Violão: entra só no refrão']);
    expect(screen.queryByText('nota longa')).toBeNull();

    await user.click(await screen.findByRole('button', { name: 'Mais 2 anotações' }));

    expect(notes()).toEqual(['Para você · Violão: entra só no refrão', 'Todos: começa à capela']);
    expect(screen.getByText('nota longa')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Ver menos' }));
    expect(screen.queryByText('nota longa')).toBeNull();
  });

  it('folds the drawings, and this browser remembers it', async () => {
    const user = userEvent.setup();
    const first = await renderApp(<SongMusicianScreen songId={songs.morningLight} />);
    await title();
    expect(chordDiagramsRegion()).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Desenhos dos acordes' }));
    expect(chordDiagramsRegion()).toBeNull();
    first.unmount();
    await renderApp(<SongMusicianScreen songId={songs.morningLight} />);
    await title();

    const row = await screen.findByRole('button', { name: 'Desenhos dos acordes' });
    await vi.waitFor(() => expect(row.getAttribute('aria-expanded')).toBe('false'));
    expect(chordDiagramsRegion()).toBeNull();
  });

  it('starts the automatic scroll at the sheet, not at the title', async () => {
    const user = userEvent.setup();
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined);
    await renderApp(<SongMusicianScreen songId={songs.morningLight} />);
    await title();
    const sheet = document.querySelector('.chord-sheet');
    if (!sheet) throw new Error('cifra não encontrada');
    vi.spyOn(sheet, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 500, 300, 900));

    await user.click(screen.getByRole('button', { name: 'Rolar automaticamente' }));

    expect(scrollBy.mock.calls[0]).toEqual([0, 428]);
  });

  it('goes on from where the person is reading when the sheet already passed the top', async () => {
    const user = userEvent.setup();
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined);
    await renderApp(<SongMusicianScreen songId={songs.morningLight} />);
    await title();
    const sheet = document.querySelector('.chord-sheet');
    if (!sheet) throw new Error('cifra não encontrada');
    vi.spyOn(sheet, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -300, 300, 900));

    await user.click(screen.getByRole('button', { name: 'Rolar automaticamente' }));

    expect(scrollBy.mock.calls.every(([, down]) => Number(down) < 20)).toBe(true);
  });

  it('opens the next song at its top', async () => {
    const user = userEvent.setup();
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined);
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(340);
    await renderApp(<MusicianScreen eventId={events.sundayMass} />);
    await title();

    await user.click(screen.getByRole('button', { name: 'Próxima' }));

    expect(scrollBy).toHaveBeenCalledWith(0, -340);
  });
});
