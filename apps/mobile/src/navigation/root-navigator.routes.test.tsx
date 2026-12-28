import { act, fireEvent, screen } from '@testing-library/react-native';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Stack, useLocalSearchParams } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';
import { MobileProviders } from '../providers/mobile-providers';
import InvitationRoute from '../app/invite';
import SharedSetlistRoute from '../app/shared-setlist';
import { fakeApi, realMinistry, realSharedSetlist } from '../test/fake-api';
import { fakeSession } from '../test/render-real-app';
import { RootNavigator } from './root-navigator';
import NotFound from '../app/+not-found';

// Com o roteador de verdade: o Expo Router inclui todo arquivo de rota, declarado ou não.
jest.unmock('expo-router');

// No Jest a configuração do Expo chega vazia: o roteador passa a ler a que o app.json produz.
jest.mock('expo-constants', () => {
  const actual = jest.requireActual('expo-constants');
  const { getConfig } = jest.requireActual('expo/config');
  const { exp } = getConfig(process.cwd(), { skipSDKVersionRequirement: true });
  return { __esModule: true, ...actual, default: { ...actual.default, expoConfig: exp } };
});

const APP_DIR = join(__dirname, '..', 'app');

/** Os arquivos de rota do app, lidos do disco: uma rota nova já nasce testada. */
function routeNames(directory = APP_DIR, prefix = ''): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      return routeNames(join(directory, entry.name), `${prefix}${entry.name}/`);
    }
    return [`${prefix}${entry.name.replace(/\.tsx$/, '')}`];
  });
}

async function openApp(
  url: string,
  session: ReturnType<typeof fakeSession>,
  inviteScreen?: typeof InvitationRoute,
  sharedScreen?: 'fragment' | typeof SharedSetlistRoute,
) {
  function Root() {
    return (
      <MobileProviders mode="real" session={session}>
        <RootNavigator />
      </MobileProviders>
    );
  }
  const routes = Object.fromEntries(
    screenNames().map((name) => [name, () => <Text>{`tela ${name}`}</Text>]),
  );
  function InvitationParams() {
    const params = useLocalSearchParams<{ '#'?: string }>();
    return <Text>{params['#'] ?? 'tela invite'}</Text>;
  }
  await renderRouter(
    {
      ...routes,
      invite: inviteScreen ?? InvitationParams,
      ...(sharedScreen && {
        'shared-setlist': sharedScreen === 'fragment' ? InvitationParams : sharedScreen,
      }),
      '+not-found': NotFound,
      _layout: Root,
      '(tabs)/_layout': () => <Stack />,
    },
    { initialUrl: url },
  );
}

/** Layouts não são telas, e a de endereço inexistente tem os próprios testes abaixo. */
const screenNames = () =>
  routeNames().filter((name) => !name.endsWith('_layout') && name !== '+not-found');

/** O caminho que um link usaria para pedir a rota. */
const urlOf = (name: string) =>
  `/${name
    .replace('(tabs)/', '')
    .replace(/^index$/, '')
    .replace(/\[\w+\]/g, '1')}`;

/** As únicas telas que quem não tem sessão pode abrir. */
const ACCESS_SCREENS = [
  'sign-in',
  'sign-up',
  'recover',
  'invite',
  'event-invite',
  'shared-setlist',
];

const guardedRoutes = screenNames()
  .filter((name) => !ACCESS_SCREENS.includes(name))
  .map((name) => [urlOf(name), name] as const);

const signedOut = () =>
  fakeSession({
    me: jest.fn(async () => null),
    send: fakeApi({ 'GET /ministries': { status: 401, body: undefined } }),
  });

describe('the real router', () => {
  it('opens the sign-in screen without a session', async () => {
    await openApp('/', signedOut());

    expect(await screen.findByText('tela sign-in')).toBeTruthy();
  });

  it.each(guardedRoutes)('keeps %s out of reach without a session', async (url, name) => {
    await openApp(url, signedOut());

    expect(await screen.findByText('tela sign-in')).toBeTruthy();
    expect(screen.queryByText(`tela ${name}`)).toBeNull();
  });

  it.each(ACCESS_SCREENS)('opens %s without a session', async (name) => {
    await openApp(`/${name}`, signedOut());

    expect(await screen.findByText(`tela ${name}`)).toBeTruthy();
  });

  it('preserves the fragment of an invitation while signed out', async () => {
    await openApp('/invite#code=test-code', signedOut());
    expect(await screen.findByText('code=test-code')).toBeTruthy();
  });

  it('keeps the link of a shared repertoire while signed out (BR40)', async () => {
    await openApp('/shared-setlist#code=test-code', signedOut(), undefined, 'fragment');
    expect(await screen.findByText('code=test-code')).toBeTruthy();
  });

  it('opens a shared repertoire without a session, and signs in from there (DEM-120)', async () => {
    const code = 'Abc123_-Abc123_-Abc123_-Abc123_-';
    const send = fakeApi();
    const session = fakeSession({
      me: async () => null,
      send,
      sendPublic: fakeApi({
        [`GET /shared-setlists/${code}`]: { status: 200, body: realSharedSetlist(code) },
      }),
    });
    await openApp(`/shared-setlist#code=${code}`, session, undefined, SharedSetlistRoute);

    expect(await screen.findByText('Compartilhado por Coro real')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Já tenho conta' }));

    expect(await screen.findByLabelText('E-mail')).toBeTruthy();
  });

  it('shows the incoming link after signing in, and joins only when confirmed (BR49)', async () => {
    const preview = { ministry: realMinistry, roleName: 'Músicos', alreadyMember: false };
    const send = fakeApi({
      'POST /invitations/preview': { status: 200, body: preview },
      'POST /invitations/accept': { status: 200, body: realMinistry },
    });
    const session = fakeSession({ me: async () => null, send });
    await openApp('/invite#code=mobile-invite', session, InvitationRoute);
    expect(await screen.findByText('Entre ou crie uma conta para aceitar o convite.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'musicista@example.test');
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-de-teste');
    await fireEvent.press(screen.getByRole('button', { name: /^Entrar$/ }));

    const join = await screen.findByRole('button', { name: 'Entrar no ministério' });
    expect(screen.getByText(/convite para entrar em Coro real/)).toBeTruthy();
    expect(send.mock.calls.filter(([path]) => path === '/invitations/accept')).toEqual([]);
    await fireEvent.press(join);

    expect(await screen.findByText('tela (tabs)/index')).toBeTruthy();
    expect(send.mock.calls.filter(([path]) => path === '/invitations/accept')).toEqual([
      ['/invitations/accept', { method: 'POST', body: { code: 'mobile-invite' } }],
    ]);
  });

  it('goes back to sign-in when the session ends', async () => {
    let endSession = () => {};
    await openApp(
      '/',
      fakeSession({
        onEnded: (listener) => {
          endSession = listener;
          return () => undefined;
        },
      }),
    );
    expect(await screen.findByText('tela (tabs)/index')).toBeTruthy();

    await act(async () => endSession());

    expect(await screen.findByText('tela sign-in')).toBeTruthy();
  });

  it('takes a member who is on an access screen to the app', async () => {
    await openApp('/sign-in', fakeSession());

    expect(await screen.findByText('tela (tabs)/index')).toBeTruthy();
  });

  it('has no first steps screen left to be sent to', async () => {
    await openApp('/onboarding', fakeSession());

    expect(await screen.findByText('Tela não encontrada')).toBeTruthy();
  });

  it('keeps an area that is switched off out of reach for a member', async () => {
    // Sem cópias no aparelho, os downloads ficam desligados (ADR-016).
    await openApp('/downloads', fakeSession());

    expect(await screen.findByText('tela (tabs)/index')).toBeTruthy();
    expect(screen.queryByText('tela downloads')).toBeNull();
  });
});

describe('an address the app does not have', () => {
  const goHome = () => fireEvent.press(screen.getByRole('button', { name: 'Ir para o início' }));

  it('is explained in Portuguese, and leads someone without a session to sign-in', async () => {
    await openApp('/nao-existe', signedOut());
    expect(await screen.findByText('Tela não encontrada')).toBeTruthy();

    await goHome();

    expect(await screen.findByText('tela sign-in')).toBeTruthy();
  });

  it('leads a member back to the app', async () => {
    await openApp('/nao-existe', fakeSession());
    await screen.findByText('Tela não encontrada');

    await goHome();

    expect(await screen.findByText('tela (tabs)/index')).toBeTruthy();
  });

  it('includes the list of routes that the router would add by itself', async () => {
    await openApp('/_sitemap', signedOut());

    expect(await screen.findByText('Tela não encontrada')).toBeTruthy();
    expect(screen.queryByText(/sitemap/i)).toBeNull();
  });
});
