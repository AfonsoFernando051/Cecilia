import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { ModerationCaseScreen } from './moderation-case-screen';

const { songs, users } = MOCK_IDS;
const asModerator = { userId: users.carla };

async function proposeAsAuthor(mock: MockApiClient) {
  await mock.controls.signInAs(users.ana);
  await mock.client.songs.proposeVersion(songs.morningLight, {
    chordPro: '[G]Proposta fictícia',
    originalKey: 'G',
  });
  await mock.controls.signInAs(users.carla);
}

describe('ModerationCaseScreen', () => {
  it('approves a new song only with evidence and confirmation', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.pending} />, asModerator);
    const approve = await screen.findByRole('button', { name: 'Aprovar e publicar' });

    await user.click(approve);
    expect(screen.getByText('Informe a evidência da autorização.')).toBeTruthy();
    expect(screen.getByText('Confirme o que a autorização cobre.')).toBeTruthy();

    await user.type(screen.getByLabelText('Evidência da autorização'), 'Autorização fictícia');
    await user.click(screen.getByRole('checkbox', { name: /exibição, distribuição e uso/ }));
    await user.click(approve);

    expect(await screen.findByText('Cifra aprovada e publicada.')).toBeTruthy();
    expect((await mock.client.songs.get(songs.pending)).song.status).toBe('published');
    expect(screen.queryByRole('button', { name: 'Aprovar e publicar' })).toBeNull();
  });

  it('compares the published version with the proposal and rejects with a reason', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.morningLight} />, {
      ...asModerator,
      setup: proposeAsAuthor,
    });
    expect(await screen.findByRole('heading', { name: 'Versão publicada' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Em análise' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Recusar' }));
    expect(screen.getByText('Informe o motivo.')).toBeTruthy();
    await user.type(screen.getByLabelText('Motivo da recusa'), 'Falta autorização');
    await user.click(screen.getByRole('button', { name: 'Recusar' }));

    expect(await screen.findByText('Cifra recusada.')).toBeTruthy();
    expect((await mock.client.moderation.queue()).history[0]?.note).toBe('Falta autorização');
  });

  it('dismisses a report keeping the song', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.reported} />, asModerator);

    await user.type(await screen.findByLabelText('Justificativa'), 'Autorização conferida');
    await user.click(screen.getByRole('button', { name: 'Arquivar denúncias' }));

    expect(await screen.findByText('Denúncias arquivadas.')).toBeTruthy();
    await waitFor(async () => expect((await mock.client.moderation.queue()).reports).toEqual([]));
  });

  it('takes a song down after confirmation', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.reported} />, asModerator);
    await user.type(await screen.findByLabelText('Justificativa'), 'Sem autorização');

    await user.click(screen.getByRole('button', { name: 'Retirar do catálogo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Retirar do catálogo' });
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar retirada' }));

    expect(await screen.findByText('Música retirada do catálogo.')).toBeTruthy();
    expect((await mock.client.moderation.get(songs.reported)).song.status).toBe('removed');
  });

  it('is closed to people who are not moderators', async () => {
    await renderApp(<ModerationCaseScreen songId={songs.pending} />);

    expect(await screen.findByText('Área restrita a moderadores')).toBeTruthy();
  });
});
