import { screen } from '@testing-library/react-native';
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

describe('RootNavigator in real mode', () => {
  it('offers only the account screen to a signed-in person', async () => {
    await renderRealApp(<RootNavigator />);

    expect(await screen.findByText('account')).toBeTruthy();
    for (const route of ['(tabs)', 'onboarding', 'sign-in', 'songs/new']) {
      expect(screen.queryByText(route)).toBeNull();
    }
  });

  it('offers the access screens without a session', async () => {
    await renderRealApp(<RootNavigator />, { me: async () => null });

    expect(await screen.findByText('sign-in')).toBeTruthy();
    expect(screen.queryByText('account')).toBeNull();
  });
});
