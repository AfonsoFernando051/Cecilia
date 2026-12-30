import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { writeWarmupSettings } from '../../providers/warmup-storage';
import { openKeyPanel } from '../../test/open-key-panel';
import { renderApp } from '../../test/render-app';
import { SongMusicianScreen } from './song-musician-screen';

/** Na demonstração, a melodia de "Caminho de Vigília" vai de Lá 3 a Ré 5, em Ré. */
const WITH_MELODY = 'song-vigil-path';
const WITHOUT_MELODY = MOCK_IDS.songs.morningLight;
const ALTO = { lowest: 53, highest: 71 };

async function openPanel(songId: string) {
  const user = userEvent.setup();
  await renderApp(<SongMusicianScreen songId={songId} />);
  await openKeyPanel(user);
  await user.click(await screen.findByRole('button', { name: 'Tom para a minha voz' }));
  return { user, panel: within(screen.getByRole('dialog', { name: 'Tom para a minha voz' })) };
}

describe('KeyForMyVoice (BR54)', () => {
  beforeEach(() => {
    localStorage.clear();
    writeWarmupSettings({ span: null });
  });

  it('asks for the range of the person first', async () => {
    const { panel } = await openPanel(WITH_MELODY);

    expect(panel.getByRole('link', { name: 'Descobrir minha extensão' }).getAttribute('href')).toBe(
      '/vocal/span',
    );
  });

  it('says how today fits, suggests the closest keys and changes only the reading', async () => {
    writeWarmupSettings({ span: ALTO });
    const { user, panel } = await openPanel(WITH_MELODY);

    expect(panel.getByText(/Passa 3 semitons do seu conforto/)).toBeTruthy();
    const keys = within(panel.getByRole('list', { name: 'Tons que cabem na sua voz' }));
    expect(keys.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Usar B. De Fá sustenido 3 a Si 4. Violão: capotraste na 2ª casa, formas de A',
      expect.stringContaining('Usar Bb'),
    ]);

    await user.click(keys.getByRole('button', { name: /^Usar B\./ }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect((screen.getByLabelText('Tom') as HTMLSelectElement).value).toBe('B');
    expect(screen.getByText('Tom pessoal (original: D)')).toBeTruthy();
  });

  it('takes the notes from the person when nobody gave them, only for this reading', async () => {
    writeWarmupSettings({ span: ALTO });
    const { user, panel } = await openPanel(WITHOUT_MELODY);
    expect(panel.getByText(/Ninguém informou as notas/)).toBeTruthy();

    await user.click(panel.getByRole('button', { name: 'Ver os tons' }));
    expect(panel.getByRole('alert').textContent).toBe(
      'Informe as duas notas da melodia ou nenhuma.',
    );

    await user.selectOptions(panel.getByLabelText('Nota mais grave da melodia'), 'Ré 4');
    await user.selectOptions(panel.getByLabelText('Nota mais aguda da melodia'), 'Si 4');
    await user.click(panel.getByRole('button', { name: 'Ver os tons' }));

    expect(panel.getByText(/Cabe na sua voz/)).toBeTruthy();
    expect(panel.getByRole('button', { name: /G · Tom de hoje/ })).toBeTruthy();
  });
});
