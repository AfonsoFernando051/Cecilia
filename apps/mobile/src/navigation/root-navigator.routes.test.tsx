import { act, screen } from '@testing-library/react-native';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';
import { MobileProviders } from '../providers/mobile-providers';
import { fakeApi } from '../test/fake-api';
import { fakeSession } from '../test/render-real-app';
import { RootNavigator } from './root-navigator';

// Com o roteador de verdade: o Expo Router inclui todo arquivo de rota, declarado ou não.
jest.unmock('expo-router');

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
    { ...routes, _layout: Root, '(tabs)/_layout': () => <Stack /> },
    { initialUrl: url },
  );
}

const screenNames = () => routeNames().filter((name) => !name.endsWith('_layout'));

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
