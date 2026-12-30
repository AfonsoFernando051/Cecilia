import { fireEvent, screen } from '@testing-library/react-native';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';
import TabsLayout from '../app/(tabs)/_layout';
import { ProfileScreen } from '../features/profile/profile-screen';
import { MobileProviders } from '../providers/mobile-providers';
import { account, fakeSession } from '../test/render-real-app';
import { RootNavigator } from './root-navigator';

// Com o roteador e a barra de abas de verdade: uma aba escondida não abre.
jest.unmock('expo-router');

const APP_DIR = join(__dirname, '..', 'app');

/** Onde a rota está no app: entre as abas ou fora delas. */
const routeOf = (name: string) =>
  existsSync(join(APP_DIR, '(tabs)', `${name}.tsx`)) ? `(tabs)/${name}` : name;

const TABS = ['index', 'events', 'songs', 'playlists', 'ministry'];

async function openProfileAsAdmin() {
  const session = fakeSession({ me: async () => ({ ...account, isAdmin: true }) });
  const screens = [...TABS.map((name) => `(tabs)/${name}`), routeOf('users'), routeOf('usage')];
  await renderRouter(
    {
      ...Object.fromEntries(screens.map((name) => [name, () => <Text>{`tela ${name}`}</Text>])),
      '(tabs)/profile': ProfileScreen,
      '(tabs)/_layout': TabsLayout,
      _layout: () => (
        <MobileProviders mode="real" session={session}>
          <RootNavigator />
        </MobileProviders>
      ),
    },
    { initialUrl: '/profile' },
  );
}

it.each([
  ['Usuários', 'users'],
  ['Uso', 'usage'],
])('opens %s from the profile of an administrator', async (label, name) => {
  await openProfileAsAdmin();

  await fireEvent.press(await screen.findByRole('link', { name: label }));

  expect(await screen.findByText(`tela ${routeOf(name)}`)).toBeTruthy();
  expect(screen).toHavePathname(`/${name}`);
});
