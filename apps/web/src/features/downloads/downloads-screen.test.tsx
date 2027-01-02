import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { publishSongsIn, signedInMock, weekendMass } from '../../test/weekend-mass';
import { acceptYouthMass } from '../../test/youth-mass-guest';
import { DownloadsScreen } from './downloads-screen';

describe('DownloadsScreen', () => {
  it('lists only events with a published setlist', async () => {
    await renderApp(<DownloadsScreen />);

    const list = await screen.findByRole('list', { name: 'Repertórios publicados' });
    expect(within(list).getByRole('link', { name: /Missa das 10h/ })).toBeTruthy();
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText(/somem ao recarregar/)).toBeTruthy();
  });

  it('lists an event of several dates once, because the copy is one (BR39)', async () => {
    const mock = await signedInMock();
    const [saturday] = await weekendMass(mock);
    await publishSongsIn(mock, saturday);
    await renderApp(<DownloadsScreen />, { mock });

    const list = await screen.findByRole('list', { name: 'Repertórios publicados' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[1]?.textContent).toContain('Sábado, 19 de dezembro e mais 1 data');
    expect(within(rows[0] as HTMLElement).queryByText(/e mais/)).toBeNull();
  });

  it('downloads and removes all copies', async () => {
    const user = userEvent.setup();
    await renderApp(<DownloadsScreen />);
    await user.click(await screen.findByRole('button', { name: 'Baixar repertório (simulado)' }));
    await screen.findByText(/Baixado · revisão 1/, undefined, { timeout: 3000 });

    await user.click(screen.getByRole('button', { name: 'Remover todos os downloads' }));

    expect(await screen.findByText('Ainda não baixado.')).toBeTruthy();
  });

  describe('validity of the copy (DEM-006)', () => {
    it('shows until when the downloaded copy holds, and renews it before the mass', async () => {
      const user = userEvent.setup();
      await renderApp(<DownloadsScreen />);
      await user.click(await screen.findByRole('button', { name: 'Baixar repertório (simulado)' }));
      await screen.findByText(/Baixado · revisão 1/, undefined, { timeout: 3000 });

      expect(screen.getByText(/Vale até 7 de dezembro às \d{2}:\d{2}/)).toBeTruthy();

      await user.click(screen.getByRole('button', { name: 'Renovar validade' }));
      expect(await screen.findByRole('progressbar', { name: 'Baixando repertório' })).toBeTruthy();
      await screen.findByText(/Baixado · revisão 1/, undefined, { timeout: 3000 });
    });

    it('blocks a copy past its validity and offers to renew it', async () => {
      const user = userEvent.setup();
      // O relógio do aparelho já passou do prazo que o servidor deu à cópia.
      await renderApp(<DownloadsScreen />, { clock: () => new Date('2026-12-08T00:00:00.000Z') });
      await user.click(await screen.findByRole('button', { name: 'Baixar repertório (simulado)' }));

      expect(
        await screen.findByText(/Cópia vencida em 7 de dezembro/, undefined, { timeout: 3000 }),
      ).toBeTruthy();
      expect(screen.getByText(/Conecte-se para renovar/)).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Renovar download' })).toBeTruthy();
      expect(screen.queryByText(/Baixado · revisão/)).toBeNull();
      expect(screen.queryByText(/Vale até/)).toBeNull();
    });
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
        await client.ministries.create({ name: 'Novo' });
      },
    });

    expect(await screen.findByText('Nada para baixar ainda')).toBeTruthy();
    expect(MOCK_IDS.events.sundayMass).toBeTruthy();
  });

  it('offers the setlists of the events the person plays as a guest (BR62)', async () => {
    const user = userEvent.setup();
    await renderApp(<DownloadsScreen />, { userId: MOCK_IDS.users.bruno, setup: acceptYouthMass });

    const list = await screen.findByRole('list', { name: 'Como convidado' });
    expect(within(list).getByRole('link', { name: /Missa jovem/ })).toBeTruthy();
    await user.click(within(list).getByRole('button', { name: 'Baixar repertório (simulado)' }));

    expect(
      await within(list).findByText(/Baixado · revisão 1/, undefined, { timeout: 3000 }),
    ).toBeTruthy();
    const own = screen.getByRole('list', { name: 'Repertórios publicados' });
    expect(within(own).queryByRole('link', { name: /Missa jovem/ })).toBeNull();
  });

  it('does not say there is nothing to download when there is an event as a guest', async () => {
    await renderApp(<DownloadsScreen />, {
      userId: MOCK_IDS.users.bruno,
      justSignedIn: true,
      setup: acceptYouthMass,
    });

    expect(await screen.findByRole('list', { name: 'Como convidado' })).toBeTruthy();
    expect(screen.queryByText('Nada para baixar ainda')).toBeNull();
  });
});
