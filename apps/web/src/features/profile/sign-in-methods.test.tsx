/** Como a conta entra, no Perfil: o Google (ADR-029) e a senha da conta do Google (ADR-038). */
import { ApiError } from '@missa/api-client';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeGoogleWeb } from '../../test/fake-google';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
import { ProfileScreen } from './profile-screen';

vi.mock('./open-document', () => ({ openDocument: vi.fn() }));

type User = ReturnType<typeof userEvent.setup>;

const methods = () => screen.findByRole('region', { name: 'Como você entra' });
/** A linha de um meio de entrada: o nome, a situação e o que dá para fazer. */
const method = async (name: string) => {
  const row = within(await methods())
    .getByText(name)
    .closest('li');
  if (!row) throw new Error(`Sem a linha de ${name}.`);
  return row;
};

async function open(overrides: Parameters<typeof renderRealApp>[1] = {}) {
  const google = fakeGoogleWeb();
  const view = renderRealApp(<ProfileScreen />, overrides, { google: google.web });
  await screen.findByText('real@exemplo.invalid');
  return { ...view, google };
}

describe('Como você entra, no Perfil', () => {
  it('shows one line per way in, with no form open', async () => {
    const { google } = await open();

    expect(await within(await methods()).findByRole('button', { name: 'Conectar' })).toBeTruthy();
    expect((await method('E-mail e senha')).textContent).toContain('Você entra assim.');
    expect((await method('Google')).textContent).toContain('Entre também com ele.');
    expect(screen.queryByLabelText(/senha/i)).toBeNull();
    expect(google.drawn()).toBe(0);
  });

  it('changes an existing password through the recovery by e-mail', async () => {
    await open();

    const link = await within(await methods()).findByRole('link', { name: 'Trocar senha' });

    expect(link.getAttribute('href')).toBe('/recover');
  });

  it('only says so when both ways are already connected', async () => {
    await open({ signInMethods: async () => ({ password: true, google: true }) });

    expect(await within(await methods()).findByText('Conectado')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Conectar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Criar senha' })).toBeNull();
  });

  it('does not offer Google without a client ID', async () => {
    renderRealApp(<ProfileScreen />);

    await within(await methods()).findByRole('link', { name: 'Trocar senha' });

    expect(within(await methods()).queryByText('Google')).toBeNull();
  });

  it('does not offer Google in the demonstration', async () => {
    await renderApp(<ProfileScreen />);

    await within(await methods()).findByRole('link', { name: 'Trocar senha' });

    expect(within(await methods()).queryByText('Google')).toBeNull();
  });

  it('says it is still checking, on a slow network', async () => {
    await open({ signInMethods: () => new Promise(() => undefined) });

    expect((await methods()).textContent).toContain('Conferindo como você entra');
    expect(screen.queryByRole('button', { name: 'Conectar' })).toBeNull();
  });

  it('says it could not check, instead of offering something that may fail', async () => {
    await open({
      signInMethods: async () => {
        throw new ApiError('network');
      },
    });

    expect(await screen.findByText(/Não foi possível conferir como você entra/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Conectar' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Trocar senha' })).toBeNull();
  });
});

describe('Conectar o Google', () => {
  async function openForm(user: User, overrides: Parameters<typeof open>[0] = {}) {
    const view = await open(overrides);
    await user.click(await screen.findByRole('button', { name: 'Conectar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Conectar o Google' });
    return { ...view, dialog };
  }

  it('asks for the password and draws the Google button', async () => {
    const { dialog, google } = await openForm(userEvent.setup());

    expect(within(dialog).getByLabelText('Sua senha')).toBeTruthy();
    expect(google.drawn()).toBe(1);
  });

  it('connects the chosen Google account with the password typed, and says so', async () => {
    const user = userEvent.setup();
    const signInMethods = vi.fn(async () => ({ password: true, google: false }));
    const { session, google } = await openForm(user, { signInMethods });
    await user.type(screen.getByLabelText('Sua senha'), 'minha-senha');
    signInMethods.mockResolvedValue({ password: true, google: true });

    await google.deliver('token-do-google');

    await waitFor(() =>
      expect(session.linkGoogle).toHaveBeenCalledWith({
        idToken: 'token-do-google',
        password: 'minha-senha',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const notice = within(await methods()).getByRole('status');
    expect(notice.textContent).toBe('Conta Google conectada. Agora você também entra com ela.');
    // O botão que abriu o diálogo saiu da tela: o foco vai para o aviso, e não se perde.
    await waitFor(() => expect(document.activeElement).toBe(notice));
    expect((await method('Google')).textContent).toContain('Conectado');
  });

  it('uses the password as it is when the Google answer arrives, not as it was when the button was drawn', async () => {
    const user = userEvent.setup();
    const { session, google } = await openForm(user);
    const drawnBefore = google.drawn();

    await user.type(screen.getByLabelText('Sua senha'), 'a');
    await user.type(screen.getByLabelText('Sua senha'), 'bc');
    await google.deliver('token-do-google');

    await waitFor(() =>
      expect(session.linkGoogle).toHaveBeenCalledWith({
        idToken: 'token-do-google',
        password: 'abc',
      }),
    );
    // Digitar não redesenha o botão, que o Google põe num quadro próprio.
    expect(google.drawn()).toBe(drawnBefore);
  });

  it('asks for the password when the Google answer arrives without one', async () => {
    const { session, google } = await openForm(userEvent.setup());

    await google.deliver('token-do-google');

    expect(await screen.findByText('Digite sua senha para vincular o Google.')).toBeTruthy();
    expect(session.linkGoogle).not.toHaveBeenCalled();
  });

  it.each([
    [new ApiError('forbidden', 'invalid_password'), 'Senha incorreta.'],
    [
      new ApiError('conflict', 'google_already_linked'),
      /já está vinculada a outra conta de Cecília/,
    ],
    [new ApiError('network'), 'Verifique a internet e tente de novo.'],
  ])('explains the refusal %#, with the form still open', async (refusal, message) => {
    const user = userEvent.setup();
    const { session, google } = await openForm(user);
    await user.type(screen.getByLabelText('Sua senha'), 'minha-senha');
    vi.mocked(session.linkGoogle).mockRejectedValueOnce(refusal);

    await google.deliver('token-do-google');

    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Conectar o Google' })).toBeTruthy();
  });

  it('explains when Google cannot be loaded', async () => {
    const { google } = await openForm(userEvent.setup());

    await google.fail();

    expect(await screen.findByText(/Não foi possível continuar com Google/)).toBeTruthy();
  });

  it('gives the focus back to the button that opened it, when the person gives up', async () => {
    const user = userEvent.setup();
    await openForm(user);

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const opener = screen.getByRole('button', { name: 'Conectar' });
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it('forgets the password typed when closed', async () => {
    const user = userEvent.setup();
    await openForm(user);
    await user.type(screen.getByLabelText('Sua senha'), 'minha-senha');

    await user.click(screen.getByRole('button', { name: 'Agora não' }));
    await user.click(screen.getByRole('button', { name: 'Conectar' }));

    expect(screen.getByLabelText('Sua senha')).toHaveProperty('value', '');
  });
});

/** Conta criada pelo Google, sem senha: cria a senha no Perfil, e o Google confirma (ADR-038). */
describe('Criar senha na conta do Google', () => {
  async function openForm(user: User) {
    const signInMethods = vi.fn(async () => ({ password: false, google: true }));
    const view = await open({ signInMethods });
    await user.click(await screen.findByRole('button', { name: 'Criar senha' }));
    const dialog = await screen.findByRole('dialog', { name: 'Criar senha' });
    return { ...view, signInMethods, dialog };
  }

  async function type(user: User, password: string, again = password) {
    await user.type(screen.getByLabelText('Nova senha'), password);
    await user.type(screen.getByLabelText('Repita a nova senha'), again);
  }

  it('says that the account has no password yet, without showing the form', async () => {
    const { google } = await open({
      signInMethods: async () => ({ password: false, google: true }),
    });

    expect(
      await within(await methods()).findByRole('button', { name: 'Criar senha' }),
    ).toBeTruthy();
    expect((await method('Google')).textContent).toMatch(/Você entra assim\..*Conectado/);
    expect((await method('E-mail e senha')).textContent).toContain('Ainda sem senha.');
    expect(screen.queryByLabelText('Nova senha')).toBeNull();
    expect(google.drawn()).toBe(0);
  });

  it('asks for the password twice, for the e-mail of the account, and for Google to confirm', async () => {
    const { dialog, google } = await openForm(userEvent.setup());

    expect(dialog.textContent).toContain(
      'Para entrar também com real@exemplo.invalid. O Google continua valendo.',
    );
    expect(within(dialog).getByLabelText('Nova senha')).toBeTruthy();
    expect(within(dialog).getByLabelText('Repita a nova senha')).toBeTruthy();
    expect(within(dialog).queryByLabelText('Sua senha')).toBeNull();
    expect(google.drawn()).toBe(1);
  });

  it('creates the password with the Google account chosen after typing it, and says so', async () => {
    const user = userEvent.setup();
    const { session, google, signInMethods } = await openForm(user);
    await type(user, 'senha-nova-1');
    signInMethods.mockResolvedValue({ password: true, google: true });

    await google.deliver('token-do-google');

    await waitFor(() =>
      expect(session.createPassword).toHaveBeenCalledWith({
        idToken: 'token-do-google',
        password: 'senha-nova-1',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const notice = within(await methods()).getByRole('status');
    expect(notice.textContent).toBe(
      'Senha criada. Agora você também entra com real@exemplo.invalid e essa senha.',
    );
    await waitFor(() => expect(document.activeElement).toBe(notice));
    expect(await screen.findByRole('link', { name: 'Trocar senha' })).toBeTruthy();
  });

  it('gives the focus back to the button that opened it, when the person gives up', async () => {
    const user = userEvent.setup();
    await openForm(user);

    await user.click(screen.getByRole('button', { name: 'Agora não' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const opener = screen.getByRole('button', { name: 'Criar senha' });
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it.each([
    ['curta', 'curta', 'Use pelo menos 8 caracteres.'],
    ['senha-nova-1', 'senha-nova-2', 'As senhas não são iguais.'],
  ])('checks the password before using the Google answer (%s)', async (password, again, text) => {
    const user = userEvent.setup();
    const { session, google } = await openForm(user);
    await type(user, password, again);

    await google.deliver('token-do-google');

    expect(await screen.findByText(text)).toBeTruthy();
    expect(session.createPassword).not.toHaveBeenCalled();
  });

  it('explains a Google account other than the one of the account', async () => {
    const user = userEvent.setup();
    const { session, google } = await openForm(user);
    await type(user, 'senha-nova-1');
    vi.mocked(session.createPassword).mockRejectedValueOnce(
      new ApiError('forbidden', 'other_google_account'),
    );

    await google.deliver('token-do-google');

    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'Essa não é a conta Google com que você entra. Escolha a conta Google vinculada à sua conta.',
    );
    expect(screen.getByLabelText('Nova senha')).toBeTruthy();
  });

  it('explains when Google cannot be loaded', async () => {
    const { google } = await openForm(userEvent.setup());

    await google.fail();

    expect(await screen.findByText(/Não foi possível continuar com Google/)).toBeTruthy();
  });
});
