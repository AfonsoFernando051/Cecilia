import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Alert, Linking, Platform, Share } from 'react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { ProfileScreen } from './profile-screen';

const hidden = { includeHiddenElements: true } as const;
const link = (name: string | RegExp) => screen.getByRole('link', { name });

const mockStoreBuild = jest.fn(() => false);
jest.mock('../../providers/store-build', () => ({ isStoreBuild: () => mockStoreBuild() }));
afterEach(() => mockStoreBuild.mockReturnValue(false));

describe('ProfileScreen', () => {
  afterEach(() => jest.restoreAllMocks());

  it('opens with the person, their e-mail and their roles on the platform', async () => {
    await renderApp(<ProfileScreen />, { userId: MOCK_IDS.users.carla });

    expect(await screen.findByRole('header', { name: 'Carla Souza' })).toBeTruthy();
    expect(screen.getByText('carla@exemplo.invalid')).toBeTruthy();
    const roles = screen.getByTestId('platform-roles');
    expect(within(roles).getByText('Moderação')).toBeTruthy();
    expect(within(roles).getByText('Administração')).toBeTruthy();
  });

  it('draws the initial of the name in place of a photo, and shows no role to a person without one', async () => {
    await renderApp(<ProfileScreen />);

    expect(await screen.findByRole('header', { name: 'Ana Ribeiro' })).toBeTruthy();
    const capital = screen.getByTestId('capital', hidden);
    expect(within(capital).getByText('A', hidden)).toBeTruthy();
    // É desenho: o nome já está ao lado.
    expect(screen.queryByTestId('capital')).toBeNull();
    expect(screen.queryByTestId('platform-roles')).toBeNull();
  });

  it('lists each ministry with the role there and which one is in use', async () => {
    await renderApp(<ProfileScreen />);

    expect(
      await screen.findByRole('link', {
        name: 'Ministério de Música Exemplo, Coordenação · 3 membros, Em uso',
      }),
    ).toBeTruthy();
    expect(link(/^Coral Jovem Exemplo, /).props.accessibilityLabel).not.toMatch(/Em uso/);
  });

  it('opens a ministry in the Ministry tab, which shows the one in use', async () => {
    await renderApp(<ProfileScreen />);
    const youth = await screen.findByRole('link', { name: /^Coral Jovem Exemplo, / });
    expect(youth.props.accessibilityHint).toBe('Passa a usar este ministério no app.');

    await fireEvent.press(youth);

    expect(router.push).toHaveBeenCalledWith('/ministry');
    expect(
      await screen.findByRole('link', { name: /^Coral Jovem Exemplo, .*, Em uso$/ }),
    ).toBeTruthy();
  });

  it('leads to creating or joining another ministry', async () => {
    await renderApp(<ProfileScreen />);

    await fireEvent.press(await screen.findByRole('link', { name: 'Criar ou entrar em outro' }));

    expect(router.push).toHaveBeenCalledWith('/join');
  });

  it('brings the sections that the tabs leave out', async () => {
    await renderApp(<ProfileScreen />);
    await screen.findByText('ana@exemplo.invalid');

    for (const [name, href] of [
      ['Calendário', '/calendar'],
      ['Downloads', '/downloads'],
      ['Templates de momentos', '/moment-templates'],
      ['Afinador', '/tuner'],
      ['Metrônomo', '/metronome'],
      ['Manual', '/manual'],
      ['Apoiar o Cecília', '/support'],
    ] as const) {
      await fireEvent.press(link(name));
      expect(router.push).toHaveBeenLastCalledWith(href);
    }
    expect(screen.queryByRole('link', { name: 'Moderação' })).toBeNull();
  });

  it('leaves the support by Pix out of the store build (BR84)', async () => {
    mockStoreBuild.mockReturnValue(true);
    await renderApp(<ProfileScreen />);

    expect(await screen.findByRole('link', { name: 'Manual' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Apoiar o Cecília' })).toBeNull();
  });

  it('adds the moderation area for moderators', async () => {
    await renderApp(<ProfileScreen />, { userId: MOCK_IDS.users.carla });

    await fireEvent.press(await screen.findByRole('link', { name: 'Moderação' }));

    expect(router.push).toHaveBeenCalledWith('/moderation');
  });

  it('leads administrators to the users, which stay out of the tab bar', async () => {
    await renderApp(<ProfileScreen />, { userId: MOCK_IDS.users.carla });

    await fireEvent.press(await screen.findByRole('link', { name: 'Usuários' }));

    expect(router.push).toHaveBeenCalledWith('/users');

    await fireEvent.press(screen.getByRole('link', { name: 'Uso' }));

    expect(router.push).toHaveBeenCalledWith('/usage');
  });

  it('chooses the theme and the colors of this device, and remembers both', async () => {
    const first = await renderApp(<ProfileScreen />);
    expect(await screen.findByRole('radio', { name: 'Do sistema', checked: true })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Cecília', checked: true })).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: 'Escuro' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Verde vivo' }));
    expect(screen.getByRole('radio', { name: 'Escuro', checked: true })).toBeTruthy();
    await first.unmount();

    await renderApp(<ProfileScreen />);

    expect(await screen.findByRole('radio', { name: 'Verde vivo', checked: true })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Escuro', checked: true })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Cecília', checked: false })).toBeTruthy();
  });

  it('shows each theme on a piece of page and each palette on a calendar page', async () => {
    await renderApp(<ProfileScreen />);
    await screen.findByRole('radio', { name: 'Claro' });

    // "Do sistema" mostra o claro e o escuro lado a lado.
    expect(screen.getAllByTestId('page-preview', hidden)).toHaveLength(4);
    expect(screen.getAllByTestId('calendar-page', hidden)).toHaveLength(5);
  });

  it('puts the name of each palette under its calendar page, where a long word fits whole', async () => {
    await renderApp(<ProfileScreen />);

    // Ao lado da folhinha, "Azul-petróleo" quebrava no meio da palavra, no celular (DEM-079).
    for (const name of ['Cecília', 'Laranja quente', 'Verde vivo', 'Azul-petróleo', 'Clássico']) {
      expect(await screen.findByRole('radio', { name })).toHaveStyle({ flexDirection: 'column' });
    }
  });

  it('leaves the reading choices to the musician mode, where they are used', async () => {
    await renderApp(<ProfileScreen />);
    await screen.findByText('ana@exemplo.invalid');

    expect(screen.queryByText('Mostrar acordes no modo músico')).toBeNull();
  });

  it('says how the account signs in, with no form open', async () => {
    await renderApp(<ProfileScreen />);

    expect(await screen.findByText('E-mail e senha')).toBeTruthy();
    expect(screen.getByText('Você entra assim.')).toBeTruthy();
    // Na demonstração não há Google.
    expect(screen.queryByText('Google')).toBeNull();
    expect(screen.queryByLabelText('Sua senha')).toBeNull();
  });

  it('changes the password through a link sent to the e-mail of the account', async () => {
    const { mock } = await renderApp(<ProfileScreen />);
    const reset = jest.spyOn(mock.client.session, 'requestPasswordReset');

    await fireEvent.press(await screen.findByRole('button', { name: 'Trocar senha' }));
    expect(
      screen.getByText(
        'Vamos enviar para ana@exemplo.invalid um link para você escolher a nova senha.',
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar instruções' }));

    expect(await screen.findByText(/^Enviamos o link/)).toBeTruthy();
    expect(reset).toHaveBeenCalledWith('ana@exemplo.invalid');
  });

  it('simulates offline mode and switches the demo account', async () => {
    const { mock } = await renderApp(<ProfileScreen />);
    await screen.findByText('ana@exemplo.invalid');

    await fireEvent(screen.getByLabelText('Simular sem conexão'), 'valueChange', true);
    expect(mock.controls.get().offline).toBe(true);
    await fireEvent(screen.getByLabelText('Simular sem conexão'), 'valueChange', false);
    await fireEvent.press(screen.getByLabelText('Conta em uso: Ana Ribeiro'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Bruno Lima' }));

    await waitFor(async () =>
      expect((await mock.client.session.me())?.id).toBe(MOCK_IDS.users.bruno),
    );
    expect(await screen.findByText('bruno@exemplo.invalid')).toBeTruthy();
  });

  const openDeletion = async () =>
    fireEvent.press(await screen.findByRole('button', { name: 'Excluir minha conta' }));

  const askForDeletion = async () => {
    await openDeletion();
    await fireEvent.changeText(await screen.findByLabelText('Sua senha'), 'senha-qualquer');
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar exclusão' }));
  };

  it('says what happens now, later and what stays, and how to undo', async () => {
    await renderApp(<ProfileScreen />, { userId: MOCK_IDS.users.bruno });

    await openDeletion();

    expect(screen.getByText('Agora: sua conta sai dos ministérios.')).toBeTruthy();
    expect(
      screen.getByText('Em 15 dias: seus dados pessoais e o que está no seu espaço são apagados.'),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'O que fica: repertórios e eventos continuam no ministério, sem o seu nome.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText('Mudou de ideia? Entre de novo em até 15 dias e o pedido é cancelado.'),
    ).toBeTruthy();
    expect(screen.getByText(/a exclusão é simulada/)).toBeTruthy();
  });

  it('deletes the account with the password, and tells how to undo it', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const { mock } = await renderApp(<ProfileScreen />, { userId: MOCK_IDS.users.bruno });

    await askForDeletion();

    await waitFor(async () => expect(await mock.client.session.me()).toBeNull());
    expect(alert).toHaveBeenCalledWith(
      'Pedido de exclusão registrado',
      expect.stringMatching(/entre de novo em até 15 dias/i),
    );
  });

  it('says why the only administrator cannot be deleted, and keeps the session', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const { mock } = await renderApp(<ProfileScreen />);

    await askForDeletion();

    expect(await screen.findByText(/única pessoa que administra/)).toBeTruthy();
    expect(await mock.client.session.me()).not.toBeNull();
    expect(alert).not.toHaveBeenCalled();
  });

  it('shows the password typed to confirm the deletion, on request', async () => {
    await renderApp(<ProfileScreen />);
    await openDeletion();

    await fireEvent.press(await screen.findByRole('button', { name: 'Mostrar: Sua senha' }));

    expect(screen.getByLabelText('Sua senha').props.secureTextEntry).toBe(false);
  });

  it('forgets the password typed when the person gives up', async () => {
    await renderApp(<ProfileScreen />);
    await openDeletion();
    await fireEvent.changeText(await screen.findByLabelText('Sua senha'), 'senha-qualquer');

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(screen.queryByLabelText('Sua senha')).toBeNull();
    await openDeletion();

    expect((await screen.findByLabelText('Sua senha')).props.value).toBe('');
  });

  it('signs out', async () => {
    const { mock } = await renderApp(<ProfileScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Sair da conta' }));

    await waitFor(async () => expect(await mock.client.session.me()).toBeNull());
  });
});

it('shows privacy and terms guidance without leaving the profile', async () => {
  await renderApp(<ProfileScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Privacidade e termos' }));
  expect(screen.getByText(/Em vigor desde/)).toBeTruthy();
  expect(screen.getByText(/microfone/)).toBeTruthy();
  expect(screen.getByText(/mantenha a senha em segredo/)).toBeTruthy();
  expect(screen.queryByText('Direitos autorais')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
  expect(screen.queryByText(/Em vigor desde/)).toBeNull();
});

const mockCopy = jest.fn();
jest.mock('../../providers/copy-text', () => ({ copyText: (text: string) => mockCopy(text) }));

describe('public recommendation', () => {
  afterEach(() => jest.restoreAllMocks());
  const url = 'https://appcecilia.com.br/about';
  it.each(['ios', 'android'] as const)(
    'shares the presentation and the public URL on %s',
    async (os) => {
      jest.replaceProperty(Platform, 'OS', os);
      const share = jest
        .spyOn(Share, 'share')
        .mockResolvedValue({ action: 'dismissedAction', activityType: undefined });
      await renderApp(<ProfileScreen />);
      await fireEvent.press(await screen.findByRole('button', { name: 'Compartilhar Cecília' }));
      expect(share).toHaveBeenCalledWith(
        os === 'ios'
          ? { message: expect.stringContaining('Conheça o Cecília'), url }
          : { message: expect.stringMatching(/^Conheça o Cecília[^]*\nhttps:\S+\/about$/) },
      );
    },
  );
  it('copies the message that presents the app, with the link', async () => {
    await renderApp(<ProfileScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Copiar mensagem' }));
    expect(mockCopy).toHaveBeenLastCalledWith(expect.stringMatching(/^Conheça o Cecília/));
    expect(mockCopy).toHaveBeenLastCalledWith(expect.stringContaining(url));
    expect(await screen.findByText('Mensagem copiada.')).toBeTruthy();
  });
  it('copies the presentation and leaves a selectable URL on failure', async () => {
    await renderApp(<ProfileScreen />);
    const copy = await screen.findByRole('button', { name: 'Copiar link do Cecília' });
    await fireEvent.press(copy);
    expect(mockCopy).toHaveBeenCalledWith(url);
    expect(await screen.findByText('Link do Cecília copiado.')).toBeTruthy();
    mockCopy.mockRejectedValueOnce(new Error());
    await fireEvent.press(copy);
    expect(await screen.findByText(/Não foi possível copiar/)).toBeTruthy();
    expect(screen.getByText(url).props.selectable).toBe(true);
  });
});

describe('official profiles', () => {
  afterEach(() => jest.restoreAllMocks());
  it.each([
    ['Instagram', 'https://www.instagram.com/appceciliaofc/'],
    ['Facebook', 'https://www.facebook.com/profile.php?id=61598331233967'],
  ])('opens the official %s', async (name, url) => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderApp(<ProfileScreen />);
    await fireEvent.press(await screen.findByRole('button', { name }));
    expect(open).toHaveBeenCalledWith(url);
  });
  it('shows the address when it cannot be opened', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no app'));
    await renderApp(<ProfileScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Instagram' }));
    expect(await screen.findByText(/https:\/\/www\.instagram\.com\/appceciliaofc/)).toBeTruthy();
  });
});
