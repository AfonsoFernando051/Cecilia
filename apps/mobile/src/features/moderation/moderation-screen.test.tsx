import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { ModerationScreen } from './moderation-screen';

const { songs, users } = MOCK_IDS;
const asModerator = { userId: users.carla };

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
});
