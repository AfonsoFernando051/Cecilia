import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { ModerationScreen } from './moderation-screen';

const { songs, users } = MOCK_IDS;
const asModerator = { userId: users.carla };
/** Um template à espera da moderação, enviado pela conta. */
const sentBy = (userId: string) => async (mock: MockApiClient) => {
  await mock.controls.signInAs(userId);
  const { id } = await mock.client.momentTemplates.create({
    type: 'wedding',
    name: 'Casamento simples',
    description: '',
    moments: ['Entrada', 'Alianças'],
  });
  await mock.client.momentTemplates.submit(id);
  await mock.controls.signInAs(users.carla);
};

describe('ModerationScreen', () => {
  it('lists what waits for review and the open reports, linking to each case', async () => {
    await renderApp(<ModerationScreen />, asModerator);

    const waiting = await screen.findByRole('list', { name: 'Aguardando análise' });
    const submission = within(waiting).getByRole('link', { name: /Canção em Moderação/ });
    expect(submission.getAttribute('href')).toBe(`/moderation/${songs.pending}`);
    expect(within(waiting).getByText(/Cifra nova · enviada por Ana Ribeiro/)).toBeTruthy();
    const reports = screen.getByRole('list', { name: 'Denúncias abertas' });
    expect(within(reports).getByRole('link', { name: /Oferta Simples/ })).toBeTruthy();
    expect(within(reports).getByText(/conferir a autorização/)).toBeTruthy();
    expect(screen.getByText('Nenhuma decisão registrada.')).toBeTruthy();
  });

  it('shows the history of decisions', async () => {
    await renderApp(<ModerationScreen />, {
      ...asModerator,
      setup: (mock) => mock.client.moderation.dismissReports(songs.reported, 'Conferido'),
    });

    const history = await screen.findByRole('list', { name: 'Histórico' });
    expect(within(history).getByText(/Denúncias arquivadas · Oferta Simples/)).toBeTruthy();
    expect(within(history).getByText(/Carla Souza/)).toBeTruthy();
    expect(screen.getByText('Nenhuma denúncia aberta.')).toBeTruthy();
  });

  it('is closed to people who are not moderators', async () => {
    await renderApp(<ModerationScreen />);

    expect(await screen.findByText('Área restrita a moderadores')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Aguardando análise' })).toBeNull();
  });

  describe('of the moment templates (BR78)', () => {
    it('approves one, with what it has and who sent it, and takes it down', async () => {
      const user = userEvent.setup();
      const { mock } = await renderApp(<ModerationScreen />, {
        ...asModerator,
        setup: sentBy(users.ana),
      });
      const waiting = await screen.findByRole('list', { name: 'Templates em análise' });
      expect(within(waiting).getByText('Novo · enviado por Ana Ribeiro')).toBeTruthy();
      expect(within(waiting).getByText('Entrada · Alianças')).toBeTruthy();

      await user.click(
        within(waiting).getByRole('button', { name: 'Aprovar template: Casamento simples' }),
      );
      const shared = await screen.findByRole('list', { name: 'Templates de todos' });
      expect(within(shared).getByText('Enviado por Ana Ribeiro')).toBeTruthy();
      expect(screen.getByText('Template aprovado · Casamento simples')).toBeTruthy();

      await user.click(
        within(shared).getByRole('button', { name: 'Retirar template: Casamento simples' }),
      );
      const dialog = await screen.findByRole('dialog');
      await user.click(within(dialog).getByRole('button', { name: 'Retirar template' }));
      expect(await within(dialog).findByText('Informe o motivo.')).toBeTruthy();
      await user.type(within(dialog).getByLabelText('Motivo'), 'Nome de pessoas');
      await user.click(within(dialog).getByRole('button', { name: 'Retirar template' }));
      expect(await screen.findByText('Nenhum template disponível para todos.')).toBeTruthy();
      expect(await mock.client.momentTemplates.listPublic()).toEqual([]);
    });

    it('refuses only with a reason, and tells the moderator when it is their own', async () => {
      const user = userEvent.setup();
      await renderApp(<ModerationScreen />, { ...asModerator, setup: sentBy(users.carla) });
      expect(await screen.findByText(/Você enviou este template/)).toBeTruthy();

      await user.click(screen.getByRole('button', { name: 'Recusar template: Casamento simples' }));
      const dialog = await screen.findByRole('dialog');
      await user.type(within(dialog).getByLabelText('Motivo'), 'Repetido');
      await user.click(within(dialog).getByRole('button', { name: 'Recusar template' }));

      expect(await screen.findByText('Nenhum template em análise.')).toBeTruthy();
      expect(screen.getByText('Template recusado · Casamento simples')).toBeTruthy();
      expect(screen.getByText('Repetido')).toBeTruthy();
    });
  });
});
