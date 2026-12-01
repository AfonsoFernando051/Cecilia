import { fireEvent, screen } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { DownloadsScreen } from './downloads-screen';

describe('DownloadsScreen', () => {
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
