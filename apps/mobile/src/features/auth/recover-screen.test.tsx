import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { RecoverScreen } from './recover-screen';
import { renderRealApp } from '../../test/render-real-app';
import { watchFieldFocus } from '../../test/field-focus';

const request = async (email: string) => {
  await fireEvent.changeText(screen.getByLabelText('E-mail'), email);
  await fireEvent.press(screen.getByRole('button', { name: 'Enviar instruções' }));
};

describe('RecoverScreen', () => {
  it('says what will be sent and for how long the link lasts', async () => {
    await renderApp(<RecoverScreen />, { userId: null });
    expect(
      screen.getByText(
        'Digite o e-mail da sua conta. Enviaremos um link para criar uma nova senha, válido por 30 minutos.',
      ),
    ).toBeTruthy();
  });

  it('confirms the request and says nothing is really sent', async () => {
    await renderApp(<RecoverScreen />, { userId: null });

    await request('ana@exemplo.invalid');

    expect(await screen.findByText(/Envio simulado: nenhum e-mail é enviado/)).toBeTruthy();
  });

  it('says when no account has the address', async () => {
    await renderApp(<RecoverScreen />, { userId: null });

    await request('ninguem@exemplo.invalid');

    expect(await screen.findByText('Não encontramos uma conta com este e-mail.')).toBeTruthy();
    expect(screen.queryByText(/caixa de entrada/)).toBeNull();
  });

  it('asks for the e-mail when it is empty', async () => {
    const focused = watchFieldFocus();
    await renderApp(<RecoverScreen />, { userId: null });

    await request('');

    await waitFor(() => expect(focused()).toBe('E-mail'));
    expect(screen.getByText('Informe o e-mail.')).toBeTruthy();
    expect(screen.queryByText(/Envio simulado/)).toBeNull();
  });

  it('explains an address without the shape of an e-mail, before asking the server', async () => {
    const focused = watchFieldFocus();
    await renderApp(<RecoverScreen />, { userId: null });

    await request('sem-arroba');

    expect(
      await screen.findByText('Confira o e-mail: use o formato nome@exemplo.com.'),
    ).toBeTruthy();
    await waitFor(() => expect(focused()).toBe('E-mail'));
    expect(screen.queryByText(/Envio simulado/)).toBeNull();
  });
});

describe('RecoverScreen in real mode', () => {
  it('does not claim that the e-mail is simulated', async () => {
    const { session } = await renderRealApp(<RecoverScreen />, { me: async () => null });

    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'real@exemplo.invalid');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar instruções' }));

    expect(await screen.findByText('Enviamos o link. Confira sua caixa de entrada.')).toBeTruthy();
    expect(screen.queryByText(/simulad/i)).toBeNull();
    expect(session.requestPasswordReset).toHaveBeenCalledWith('real@exemplo.invalid');
  });
});
