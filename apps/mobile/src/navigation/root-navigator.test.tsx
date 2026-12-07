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
  return { Stack, useRouter: () => jest.requireActual('../test/router-mock').router };
});

const NOT_CONNECTED = ['downloads', 'plans'];

describe('RootNavigator in real mode', () => {
  it('offers the connected areas to a member, and none of the others', async () => {
    await renderRealApp(<RootNavigator />);

    for (const route of [
      '(tabs)',
      'events/new',
      'events/[id]',
      'events/[id]/edit',
      'songs/new',
      'songs/[id]',
      'songs/[id]/new-version',
      'play/[eventId]',
      'moderation',
      'moderation/[id]',
      'join',
      'calendar',
    ]) {
      expect(await screen.findByText(route)).toBeTruthy();
    }
    for (const route of [...NOT_CONNECTED, 'account', 'onboarding', 'sign-in']) {
      expect(screen.queryByText(route)).toBeNull();
    }
  });

  it('offers only onboarding to an account without a ministry', async () => {
    await renderRealApp(<RootNavigator />, {
      send: fakeApi({ 'GET /ministries': { status: 200, body: [] } }),
    });

    expect(await screen.findByText('onboarding')).toBeTruthy();
    expect(screen.queryByText('(tabs)')).toBeNull();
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
