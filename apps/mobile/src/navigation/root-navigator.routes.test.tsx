import { act, fireEvent, screen } from '@testing-library/react-native';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';
import { MobileProviders } from '../providers/mobile-providers';
import { fakeApi } from '../test/fake-api';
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

async function openApp(url: string, session: ReturnType<typeof fakeSession>) {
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
  await renderRouter(
    { ...routes, '+not-found': NotFound, _layout: Root, '(tabs)/_layout': () => <Stack /> },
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
const ACCESS_SCREENS = ['sign-in', 'sign-up', 'recover'];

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

  it('takes an account without a ministry to onboarding', async () => {
    await openApp(
      '/',
      fakeSession({ send: fakeApi({ 'GET /ministries': { status: 200, body: [] } }) }),
    );

    expect(await screen.findByText('tela onboarding')).toBeTruthy();
  });

  it('keeps an area that is switched off out of reach for a member', async () => {
    await openApp('/plans', fakeSession());

    expect(await screen.findByText('tela (tabs)/index')).toBeTruthy();
    expect(screen.queryByText('tela plans')).toBeNull();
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
