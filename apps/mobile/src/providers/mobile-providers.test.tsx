import { useSession, useTuner, useTunerAvailable } from '@missa/app-core';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';
import { appStateOf } from '../test/app-state';
import {
  audioDevice,
  getRecordingPermissionsAsync,
  PERMISSIONS,
  requestRecordingPermissionsAsync,
} from '../test/expo-audio-mock';
import { googleClientIds } from '../test/render-real-app';
import { items } from '../test/secure-store-mock';
import { MobileProviders } from './mobile-providers';

const API = 'https://api.exemplo.invalid/api/v1';
const account = {
  id: '1',
  displayName: 'Pessoa da API',
  email: 'api@exemplo.invalid',
  isModerator: false,
  isAdmin: false,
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
    if (path === '/auth/token/google') return reply(200, { user: account, ...tokens() });
    if (path === '/auth/token/logout') return new Response(null, { status: 204 });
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

function GoogleProbe() {
  const { status, user, signInWithGoogle, signOut } = useSession();
  return (
    <>
      <Text>{`${status} ${user?.displayName ?? ''}`.trim()}</Text>
      <Pressable accessibilityRole="button" onPress={() => void signInWithGoogle?.()}>
        <Text>google</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => void signOut()}>
        <Text>sair</Text>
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

  it('keeps, renews and ends a session opened with Google like any other', async () => {
    const fetch = stubApi();
    const withGoogle = () =>
      render(
        <MobileProviders mode="real" apiUrl={API} googleClientIds={googleClientIds}>
          <GoogleProbe />
        </MobileProviders>,
      );
    const first = await withGoogle();
    await fireEvent.press(await screen.findByRole('button', { name: 'google' }));
    expect(await screen.findByText('signed-in Pessoa da API')).toBeTruthy();
    expect([...items.values()]).toEqual(['refresh-1']);
    await first.unmount();

    await withGoogle();
    expect(await screen.findByText('signed-in Pessoa da API')).toBeTruthy();
    expect([...items.values()]).toEqual(['refresh-2']);
    await fireEvent.press(screen.getByRole('button', { name: 'sair' }));

    expect(await screen.findByText('signed-out')).toBeTruthy();
    expect([...items.values()]).toEqual([]);
    expect(fetch.mock.calls.map(([url]) => String(url))).toContain(`${API}/auth/token/logout`);
  });

  it('stops with an explanation when Google is half configured', async () => {
    await render(
      <MobileProviders mode="real" apiUrl={API} googleClientIds={{ iosClientId: 'x' }}>
        <Probe />
      </MobileProviders>,
    );

    expect(screen.getByText('Configuração incompleta')).toBeTruthy();
    expect(screen.getByText(/EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID/)).toBeTruthy();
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

describe('MobileProviders and the tuner (ADR-033)', () => {
  function TunerEntry() {
    return <Text>{useTunerAvailable() ? 'tuner available' : 'no tuner'}</Text>;
  }

  function Tuner() {
    const { status, retry } = useTuner({ mode: { kind: 'chromatic' }, referenceA4: 440 });
    return <Text onPress={retry}>{status.kind}</Text>;
  }

  it.each([
    ['demo', undefined],
    ['real', API],
  ] as const)(
    'offers the tuner in %s mode, without asking for the microphone',
    async (mode, url) => {
      await render(
        <MobileProviders mode={mode} apiUrl={url}>
          <TunerEntry />
        </MobileProviders>,
      );

      expect(screen.getByText('tuner available')).toBeTruthy();
      // BR26: abrir o app não pede nem lê o microfone; só a tela do afinador o faz.
      expect(getRecordingPermissionsAsync).not.toHaveBeenCalled();
      expect(audioDevice.streams).toEqual([]);
    },
  );

  it('listens through the device microphone and stops it in the background (BR26)', async () => {
    const phone = appStateOf('active');
    const view = await render(
      <MobileProviders mode="demo">
        <Tuner />
      </MobileProviders>,
    );
    expect(await screen.findByText('listening')).toBeTruthy();
    const [first] = audioDevice.streams;

    await phone.moveTo('background');

    expect(screen.getByText('paused')).toBeTruthy();
    expect(first?.release).toHaveBeenCalledTimes(1);
    await phone.moveTo('active');
    expect(await screen.findByText('listening')).toBeTruthy();
    expect(audioDevice.streams).toHaveLength(2);
    expect(requestRecordingPermissionsAsync).not.toHaveBeenCalled();
    await view.unmount();
    expect(audioDevice.streams[1]?.release).toHaveBeenCalledTimes(1);
  });

  it('does not cancel its own question while Android shows the permission dialog', async () => {
    const phone = appStateOf('active');
    audioDevice.permission = PERMISSIONS.unanswered;
    requestRecordingPermissionsAsync.mockImplementationOnce(async () => {
      // O diálogo é outra Activity: o AppState passa a segundo plano enquanto a pessoa responde.
      phone.goTo('background');
      audioDevice.permission = PERMISSIONS.granted;
      return PERMISSIONS.granted;
    });
    await render(
      <MobileProviders mode="demo">
        <Tuner />
      </MobileProviders>,
    );
    const explanation = await screen.findByText('explaining');
    expect(requestRecordingPermissionsAsync).not.toHaveBeenCalled();
    await fireEvent.press(explanation);

    expect(await screen.findByText('listening')).toBeTruthy();
    await phone.moveTo('active');

    expect(screen.getByText('listening')).toBeTruthy();
    expect(requestRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(audioDevice.streams).toHaveLength(1);
  });
});
