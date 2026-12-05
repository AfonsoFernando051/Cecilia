import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { ModerationCaseScreen } from './moderation-case-screen';

const { songs, users } = MOCK_IDS;
const open = (songId: string, userId: string = users.carla) =>
  renderApp(<ModerationCaseScreen songId={songId} />, { userId });
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

describe('ModerationCaseScreen', () => {
  it('approves a new song only with evidence and confirmation', async () => {
    const { mock } = await open(songs.pending);
    await screen.findByRole('button', { name: 'Aprovar e publicar' });

    await press('Aprovar e publicar');
    expect(screen.getByText('Informe a evidência da autorização.')).toBeTruthy();
    expect(screen.getByText('Confirme o que a autorização cobre.')).toBeTruthy();

    await fireEvent.changeText(
      screen.getByLabelText('Evidência da autorização'),
      'Autorização fictícia',
    );
    await fireEvent(
      screen.getByLabelText('A autorização cobre exibição, distribuição e uso offline'),
      'valueChange',
      true,
    );
    await press('Aprovar e publicar');

    expect(await screen.findByText('Cifra aprovada e publicada.')).toBeTruthy();
    expect((await mock.client.songs.get(songs.pending)).song.status).toBe('published');
  });

  it('rejects with a reason', async () => {
    const { mock } = await open(songs.pending);
    await screen.findByRole('button', { name: 'Recusar' });

    await press('Recusar');
    expect(screen.getByText('Informe o motivo.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Motivo da recusa'), 'Falta autorização');
    await press('Recusar');

    expect(await screen.findByText('Cifra recusada.')).toBeTruthy();
    expect((await mock.client.moderation.queue()).history[0]?.note).toBe('Falta autorização');
  });

  it('dismisses a report keeping the song', async () => {
    const { mock } = await open(songs.reported);

    await fireEvent.changeText(await screen.findByLabelText('Justificativa'), 'Conferida');
    await press('Arquivar denúncias');

    expect(await screen.findByText('Denúncias arquivadas.')).toBeTruthy();
    expect((await mock.client.moderation.queue()).reports).toEqual([]);
  });

  it('takes a song down after confirmation', async () => {
    const { mock } = await open(songs.reported);
    await fireEvent.changeText(await screen.findByLabelText('Justificativa'), 'Sem autorização');

    await press('Retirar do catálogo');
    await press('Confirmar retirada');

    expect(await screen.findByText('Música retirada do catálogo.')).toBeTruthy();
    expect((await mock.client.moderation.get(songs.reported)).song.status).toBe('removed');
  });

  it('is closed to people who are not moderators', async () => {
    await open(songs.pending, users.ana);

    expect(await screen.findByText('Área restrita a moderadores')).toBeTruthy();
  });
});
