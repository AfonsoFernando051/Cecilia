import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { ModerationScreen } from './moderation-screen';

const { songs, users } = MOCK_IDS;
const asModerator = { userId: users.carla };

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
});
