import { fireEvent, screen } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { RecoverScreen } from './recover-screen';

const request = async (email: string) => {
  await fireEvent.changeText(screen.getByLabelText('E-mail'), email);
  await fireEvent.press(screen.getByRole('button', { name: 'Enviar instruções' }));
};

describe('RecoverScreen', () => {
  it('confirms the request and says nothing is really sent', async () => {
    await renderApp(<RecoverScreen />, { userId: null });

    await request('ana@exemplo.invalid');

    expect(await screen.findByText(/Envio simulado: nenhum e-mail é enviado/)).toBeTruthy();
  });

  it('explains an invalid address without confirming', async () => {
    await renderApp(<RecoverScreen />, { userId: null });

    await request('sem-arroba');

    expect(await screen.findByText('Há campos obrigatórios vazios ou inválidos.')).toBeTruthy();
    expect(screen.queryByText(/Envio simulado/)).toBeNull();
  });
});
