import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { chordDiagramsRegion } from '../../test/chord-sheet-queries';
import { renderApp } from '../../test/render-app';
import { SongMusicianScreen } from './song-musician-screen';

const region = () => {
  const found = chordDiagramsRegion();
  if (!found) throw new Error('sem desenhos');
  return found;
};
const change = (name: string) =>
  within(region()).getByRole('button', {
    name: new RegExp(`^Forma \\d/\\d de ${name}\\.`),
  });
const diagram = (name: string) =>
  within(region())
    .getByRole('img', { name: new RegExp(`^${name}: `) })
    .getAttribute('aria-label');

async function open() {
  await renderApp(<SongMusicianScreen songId={MOCK_IDS.songs.morningLight} />);
  await screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' });
}

describe('changing the shape of a chord (BR86)', () => {
  afterEach(() => localStorage.clear());

  it('draws the next shape of that chord only', async () => {
    const user = userEvent.setup();
    await open();
    const [g, c] = [diagram('G'), diagram('C')];
    expect(change('G').textContent).toMatch(/^Forma 1\/\d$/);

    await user.click(change('G'));

    expect(change('G').textContent).toMatch(/^Forma 2\/\d$/);
    expect(diagram('G')).not.toBe(g);
    expect(diagram('C')).toBe(c);
  });

  it('draws the chosen shape over the chord of the sheet too', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(change('G'));

    const chord = document.querySelector('.chord-sheet .chord-preview-anchor');
    if (!chord) throw new Error('sem acorde na cifra');
    expect(chord.textContent).toBe('G');
    await user.hover(chord);

    expect(
      within(screen.getByRole('tooltip', { hidden: true }))
        .getByRole('img', { hidden: true })
        .getAttribute('aria-label'),
    ).toBe(diagram('G'));
  });
});
