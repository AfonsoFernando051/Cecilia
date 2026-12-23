import { fireEvent, screen, within } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { router } from '../../test/router-mock';
import { items } from '../../test/secure-store-mock';
import { SongMusicianScreen } from './song-musician-screen';

const WITH_MELODY = 'song-vigil-path';

async function openPanel() {
  await renderApp(<SongMusicianScreen songId={WITH_MELODY} />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Tom para a minha voz' }));
  return within(screen.getByTestId('key-for-my-voice'));
}

describe('KeyForMyVoice (BR54)', () => {
  it('asks for the range of the person first', async () => {
    const panel = await openPanel();

    await fireEvent.press(panel.getByRole('button', { name: 'Descobrir minha extensão' }));

    expect(router.push).toHaveBeenCalledWith('/vocal/span');
  });

  it('suggests the closest key that fits, and changes only the reading', async () => {
    items.set('missa.vocal', JSON.stringify({ span: { lowest: 53, highest: 71 } }));
    const panel = await openPanel();
    expect(await panel.findByText(/Passa 3 semitons do seu conforto/)).toBeTruthy();

    await fireEvent.press(
      panel.getByRole('button', {
        name: 'Usar B. De Fá sustenido 3 a Si 4. Violão: capotraste na 2ª casa, formas de A',
      }),
    );

    expect(screen.queryByTestId('key-for-my-voice')).toBeNull();
    expect(screen.getByText('Tom pessoal (original: D)')).toBeTruthy();
    expect(screen.getByLabelText(/^Tom: B/)).toBeTruthy();
  });
});
