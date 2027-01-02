import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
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
  it('lists what waits for review and the open reports, opening each case', async () => {
    await renderApp(<ModerationScreen />, asModerator);

    await fireEvent.press(
      await screen.findByRole('button', {
        name: /Canção em Moderação, Cifra nova · enviada por Ana Ribeiro/,
      }),
    );
    expect(router.push).toHaveBeenCalledWith(`/moderation/${songs.pending}`);
    expect(screen.getByRole('button', { name: /Oferta Simples/ })).toBeTruthy();
    expect(screen.getByText('Nenhuma decisão registrada.')).toBeTruthy();
  });

  it('shows the history of decisions', async () => {
    await renderApp(<ModerationScreen />, {
      ...asModerator,
      setup: (mock) => mock.client.moderation.dismissReports(songs.reported, 'Conferido'),
    });

    expect(await screen.findByText(/Denúncias arquivadas · Oferta Simples/)).toBeTruthy();
    expect(screen.getByText('Nenhuma denúncia aberta.')).toBeTruthy();
  });

  it('is closed to people who are not moderators', async () => {
    await renderApp(<ModerationScreen />);

    expect(await screen.findByText('Área restrita a moderadores')).toBeTruthy();
  });

  describe('of the moment templates (BR78)', () => {
    const press = async (name: string) =>
      fireEvent.press(await screen.findByRole('button', { name }));

    it('approves one, with what it has and who sent it, and takes it down', async () => {
      const { mock } = await renderApp(<ModerationScreen />, {
        ...asModerator,
        setup: sentBy(users.ana),
      });
      expect(await screen.findByText('Novo · enviado por Ana Ribeiro')).toBeTruthy();
      expect(screen.getByText('Entrada · Alianças')).toBeTruthy();

      await press('Aprovar template: Casamento simples');
      expect(await screen.findByText('Enviado por Ana Ribeiro')).toBeTruthy();
      expect(screen.getByText('Template aprovado · Casamento simples')).toBeTruthy();

      await press('Retirar template: Casamento simples');
      await press('Retirar template');
      expect(await screen.findByText('Informe o motivo.')).toBeTruthy();
      await fireEvent.changeText(screen.getByLabelText('Motivo'), 'Nome de pessoas');
      await press('Retirar template');
      expect(await screen.findByText('Nenhum template disponível para todos.')).toBeTruthy();
      expect(await mock.client.momentTemplates.listPublic()).toEqual([]);
    });

    it('refuses only with a reason, and tells the moderator when it is their own', async () => {
      await renderApp(<ModerationScreen />, { ...asModerator, setup: sentBy(users.carla) });
      expect(await screen.findByText(/Você enviou este template/)).toBeTruthy();

      await press('Recusar template: Casamento simples');
      await fireEvent.changeText(await screen.findByLabelText('Motivo'), 'Repetido');
      await press('Recusar template');

      expect(await screen.findByText('Nenhum template em análise.')).toBeTruthy();
      expect(screen.getByText('Template recusado · Casamento simples')).toBeTruthy();
      expect(screen.getByText('Repetido')).toBeTruthy();
    });
  });
});
