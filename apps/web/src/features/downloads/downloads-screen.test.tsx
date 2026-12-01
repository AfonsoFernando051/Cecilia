import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { DownloadsScreen } from './downloads-screen';

describe('DownloadsScreen', () => {
  it('lists only events with a published setlist', async () => {
    await renderApp(<DownloadsScreen />);

    const list = await screen.findByRole('list', { name: 'Repertórios publicados' });
    expect(within(list).getByRole('link', { name: /Missa das 10h/ })).toBeTruthy();
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText(/somem ao recarregar/)).toBeTruthy();
  });

  it('downloads and removes all copies', async () => {
    const user = userEvent.setup();
    await renderApp(<DownloadsScreen />);
    await user.click(await screen.findByRole('button', { name: 'Baixar repertório (simulado)' }));
    await screen.findByText(/Baixado · revisão 1/, undefined, { timeout: 3000 });

    await user.click(screen.getByRole('button', { name: 'Remover todos os downloads' }));

    expect(await screen.findByText('Ainda não baixado.')).toBeTruthy();
  });

  it('explains when there is nothing to download', async () => {
    await renderApp(<DownloadsScreen />, {
      userId: null,
      setup: async ({ client }) => {
        await client.session.signUp({
          displayName: 'Nova',
          email: 'n@exemplo.invalid',
          password: '12345678',
        });
        await client.ministries.create({ name: 'Novo', community: '' });
      },
    });

    expect(await screen.findByText('Nada para baixar ainda')).toBeTruthy();
    expect(MOCK_IDS.events.sundayMass).toBeTruthy();
  });
});
