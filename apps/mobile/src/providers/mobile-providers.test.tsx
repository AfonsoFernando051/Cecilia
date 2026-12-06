import { useSession } from '@missa/app-core';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';
import { items } from '../test/secure-store-mock';
import { MobileProviders } from './mobile-providers';

const API = 'https://api.exemplo.invalid/api/v1';
const account = {
  id: '1',
  displayName: 'Pessoa da API',
  email: 'api@exemplo.invalid',
  isModerator: false,
};

/** API de mentira: aceita o login e troca o segredo a cada renovação. */
function stubApi() {
  let issued = 0;
  const tokens = () => {
    issued += 1;
    return { accessToken: `access-${issued}`, refreshToken: `refresh-${issued}`, expiresIn: 900 };
  };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
  return jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const path = String(input).replace(API, '');
    if (path === '/auth/token/login') return reply(200, { user: account, ...tokens() });
    if (path === '/auth/token/refresh') return reply(200, tokens());
    return reply(200, account);
  });
}

function Probe() {
  const { status, user, signIn } = useSession();
  return (
    <>
      <Text>{`${status} ${user?.displayName ?? ''}`.trim()}</Text>
      <Pressable accessibilityRole="button" onPress={() => void signIn(account.email, 'senha')}>
        <Text>entrar</Text>
      </Pressable>
    </>
  );
}

const openApp = () =>
  render(
    <MobileProviders mode="real" apiUrl={API}>
      <Probe />
    </MobileProviders>,
  );

describe('MobileProviders in real mode', () => {
  afterEach(() => jest.restoreAllMocks());

  it('restores the session after the app is closed and opened again', async () => {
    const fetch = stubApi();
    const first = await openApp();
    expect(await screen.findByText('signed-out')).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'entrar' }));
    expect(await screen.findByText('signed-in Pessoa da API')).toBeTruthy();
    expect([...items.values()]).toEqual(['refresh-1']);
    await first.unmount();

    await openApp();

    expect(await screen.findByText('signed-in Pessoa da API')).toBeTruthy();
    expect([...items.values()]).toEqual(['refresh-2']);
  });

  it('shows what is missing instead of falling back to the demonstration', async () => {
    await render(
      <MobileProviders mode="real" apiUrl="">
        <Probe />
      </MobileProviders>,
    );

    expect(screen.getByText('Configuração incompleta')).toBeTruthy();
    expect(screen.getByText(/EXPO_PUBLIC_API_URL/)).toBeTruthy();
    expect(screen.queryByText('entrar')).toBeNull();
  });
});
