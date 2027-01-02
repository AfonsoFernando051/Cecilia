import { screen } from '@testing-library/react-native';
import { fakeApi } from '../test/fake-api';
import { renderRealApp } from '../test/render-real-app';
import { RootNavigator } from './root-navigator';

// Cada tela registrada vira um texto com o nome da rota, se a guarda permitir.
jest.mock('expo-router', () => {
  const { createElement, Fragment } = jest.requireActual('react');
  const { Text } = jest.requireActual('react-native');
  const Stack = ({ children }: { children: unknown }) => createElement(Fragment, null, children);
  Stack.Screen = ({ name }: { name: string }) => createElement(Text, null, name);
  Stack.Protected = ({ guard, children }: { guard: boolean; children: unknown }) =>
    guard ? createElement(Fragment, null, children) : null;
  return {
    Stack,
    usePathname: () => '/',
    useRouter: () => jest.requireActual('../test/router-mock').router,
  };
});

const mockStoreBuild = jest.fn(() => false);
jest.mock('../providers/store-build', () => ({ isStoreBuild: () => mockStoreBuild() }));
afterEach(() => mockStoreBuild.mockReturnValue(false));

// Sem cópias no aparelho, os downloads ficam desligados (ADR-016).
const NOT_CONNECTED = ['downloads'];

describe('RootNavigator in real mode', () => {
  it('offers the connected areas to a member, and none of the others', async () => {
    await renderRealApp(<RootNavigator />);

    for (const route of [
      '(tabs)',
      'events/new',
      'events/[id]',
      'events/[id]/edit',
      'events/[id]/conversion',
      'songs/new',
      'songs/[id]',
      'songs/[id]/new-version',
      'play/[eventId]',
      'playlists/[id]',
      'play/playlist/[playlistId]',
      'moderation',
      'moderation/[id]',
      'join',
      'calendar',
      // O Pix vem com o app (BR79).
      'support',
      // O afinador não depende de área do servidor (BR27).
      'tuner',
      // O metrônomo também não (BR55).
      'metronome',
    ]) {
      expect(await screen.findByText(route)).toBeTruthy();
    }
    for (const route of [...NOT_CONNECTED, 'account', 'sign-in']) {
      expect(screen.queryByText(route)).toBeNull();
    }
  });

  it('has no route to the support by Pix in the store build (BR84)', async () => {
    mockStoreBuild.mockReturnValue(true);
    await renderRealApp(<RootNavigator />);

    expect(await screen.findByText('manual')).toBeTruthy();
    expect(screen.queryByText('support')).toBeNull();
  });

  it('offers the access screens without a session', async () => {
    await renderRealApp(<RootNavigator />, {
      me: async () => null,
      send: fakeApi({ 'GET /ministries': { status: 401, body: undefined } }),
    });

    expect(await screen.findByText('sign-in')).toBeTruthy();
    expect(screen.queryByText('(tabs)')).toBeNull();
  });
});
