import { fireEvent, screen } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { RecoverScreen } from './recover-screen';
import { renderRealApp } from '../../test/render-real-app';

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

describe('RecoverScreen in real mode', () => {
  it('does not claim that the e-mail is simulated', async () => {
    const { session } = await renderRealApp(<RecoverScreen />, { me: async () => null });

    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'real@exemplo.invalid');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar instruções' }));

    expect(
      await screen.findByText('Se houver uma conta com este e-mail, ela receberá as instruções.'),
    ).toBeTruthy();
    expect(screen.queryByText(/simulad/i)).toBeNull();
    expect(session.requestPasswordReset).toHaveBeenCalledWith('real@exemplo.invalid');
  });
});
