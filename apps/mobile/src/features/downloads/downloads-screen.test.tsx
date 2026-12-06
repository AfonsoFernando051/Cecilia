import { fireEvent, screen } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { DownloadsScreen } from './downloads-screen';

describe('DownloadsScreen', () => {
  describe('validity of the copy (DEM-006)', () => {
    const download = async () =>
      fireEvent.press(await screen.findByRole('button', { name: 'Baixar repertório (simulado)' }));

    it('shows until when the downloaded copy holds, and renews it before the mass', async () => {
      await renderApp(<DownloadsScreen />);
      await download();
      await screen.findByText(/Baixado · revisão 1/);

      expect(screen.getByText(/Vale até 7 de dezembro às \d{2}:\d{2}/)).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: 'Renovar validade' }));
      expect(await screen.findByRole('progressbar', { name: 'Baixando repertório' })).toBeTruthy();
      await screen.findByText(/Baixado · revisão 1/);
    });

    it('blocks a copy past its validity and offers to renew it', async () => {
      // O relógio do aparelho já passou do prazo que o servidor deu à cópia.
      await renderApp(<DownloadsScreen />, { clock: () => new Date('2026-12-08T00:00:00.000Z') });
      await download();

      expect(await screen.findByText(/Cópia vencida em 7 de dezembro/)).toBeTruthy();
      expect(screen.getByText(/Conecte-se para renovar/)).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Renovar download' })).toBeTruthy();
      expect(screen.queryByText(/Baixado · revisão/)).toBeNull();
      expect(screen.queryByText(/Vale até/)).toBeNull();
    });
  });

  it('lists published setlists, downloads and removes all', async () => {
    await renderApp(<DownloadsScreen />);
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Baixar repertório (simulado)' }),
    );
    await screen.findByText(/Baixado · revisão 1/);

    await fireEvent.press(screen.getByRole('button', { name: 'Remover todos os downloads' }));

    expect(await screen.findByText('Ainda não baixado.')).toBeTruthy();
    expect(screen.getByText(/somem ao fechar o app/)).toBeTruthy();
  });
});
