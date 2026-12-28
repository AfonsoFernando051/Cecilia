import { ApiError, type DeviceSubscription } from '@missa/api-client';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '@missa/domain';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { fakePushDevice, withAndroidPush } from '../../test/fake-push-device';
import { renderApp } from '../../test/render-app';
import { ProfileScreen } from './profile-screen';

const switchOf = (name: string) => screen.getByRole('switch', { name });
const findReminders = () =>
  screen.findByRole('switch', { name: 'Lembrar de publicar o repertório' });

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

describe('Notificações no Perfil (BR44)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('shows both reminders on, with the default leads, for an account that never chose', async () => {
    await renderApp(<ProfileScreen />);

    expect(await screen.findByRole('header', { name: 'Notificações' })).toBeTruthy();
    expect((await findReminders()).props.value).toBe(true);
    expect(screen.getByLabelText('Começar a lembrar: 3 dias antes')).toBeTruthy();
    expect(screen.getByLabelText('Repetir: Todo dia')).toBeTruthy();
    expect(switchOf('Avisar antes do início').props.value).toBe(true);
    expect(screen.getByLabelText('Quando avisar: 1 hora antes')).toBeTruthy();
  });

  it('turns a reminder off for the whole account and hides its choices', async () => {
    const { mock } = await renderApp(<ProfileScreen />);
    await fireEvent(await findReminders(), 'valueChange', false);

    await waitFor(() => expect(screen.queryByLabelText(/^Começar a lembrar/)).toBeNull());
    await waitFor(async () =>
      expect((await mock.client.notifications.preferences()).setlist.enabled).toBe(false),
    );
  });

  it('changes when the reminders go out', async () => {
    const { mock } = await renderApp(<ProfileScreen />);
    await fireEvent.press(await screen.findByLabelText('Começar a lembrar: 3 dias antes'));
    await fireEvent.press(screen.getByText('7 dias antes'));
    await fireEvent.press(screen.getByLabelText('Repetir: Todo dia'));
    await fireEvent.press(screen.getByText('Uma vez'));
    await fireEvent.press(screen.getByLabelText('Quando avisar: 1 hora antes'));
    await fireEvent.press(screen.getByText('15 minutos antes'));

    await waitFor(async () =>
      expect(await mock.client.notifications.preferences()).toEqual({
        setlist: { enabled: true, leadDays: 7, repeatHours: null },
        start: { enabled: true, leadMinutes: 15 },
        roster: { enabled: true },
      }),
    );
    expect(screen.getByLabelText('Repetir: Uma vez')).toBeTruthy();
  });

  it('turns the roster notices off, without asking when (BR60)', async () => {
    const { mock } = await renderApp(<ProfileScreen />);

    await fireEvent(
      await screen.findByRole('switch', { name: 'Avisar sobre a escala' }),
      'valueChange',
      false,
    );

    await waitFor(async () =>
      expect((await mock.client.notifications.preferences()).roster).toEqual({ enabled: false }),
    );
  });

  it('goes back to what was saved and explains when saving fails', async () => {
    const initialRead = deferred<typeof DEFAULT_NOTIFICATION_PREFERENCES>();
    const { mock } = await renderApp(<ProfileScreen />, {
      setup: async ({ client }) => {
        jest.spyOn(client.notifications, 'preferences').mockReturnValueOnce(initialRead.promise);
      },
    });
    await screen.findByRole('header', { name: 'Notificações' });
    expect(screen.queryByRole('switch', { name: 'Avisar antes do início' })).toBeNull();
    initialRead.resolve(DEFAULT_NOTIFICATION_PREFERENCES);
    const startReminder = await screen.findByRole('switch', { name: 'Avisar antes do início' });
    const save = deferred<typeof DEFAULT_NOTIFICATION_PREFERENCES>();
    const change = jest
      .spyOn(mock.client.notifications, 'changePreferences')
      .mockReturnValueOnce(save.promise);

    await fireEvent(startReminder, 'valueChange', false);

    expect(change).toHaveBeenCalledTimes(1);
    expect(change).toHaveBeenCalledWith({
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      start: { ...DEFAULT_NOTIFICATION_PREFERENCES.start, enabled: false },
    });
    await waitFor(() => expect(switchOf('Avisar antes do início').props.value).toBe(false));
    save.reject(new ApiError('server'));

    expect(
      await screen.findByText('Não foi possível salvar a escolha. Tente de novo.'),
    ).toBeTruthy();
    expect(switchOf('Avisar antes do início').props.value).toBe(true);
    expect(await mock.client.notifications.preferences()).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
  });
});

describe('Avisos neste aparelho (BR45)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('says reminders are not available without a push service, as in the demo', async () => {
    await renderApp(<ProfileScreen />, { pushDevice: fakePushDevice() });

    expect(
      await screen.findByText('Os avisos por notificação ainda não estão disponíveis.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ativar neste aparelho' })).toBeNull();
  });

  it('asks for the permission only on the tap, then shows the device on', async () => {
    const device = fakePushDevice();
    let devices: DeviceSubscription[] = [];
    await renderApp(<ProfileScreen />, {
      pushDevice: device,
      setup: async (mock) => {
        devices = withAndroidPush(mock);
      },
    });
    const activate = await screen.findByRole('button', { name: 'Ativar neste aparelho' });
    expect(screen.getByText('Os avisos não chegam a este aparelho.')).toBeTruthy();
    expect(device.register).not.toHaveBeenCalled();

    await fireEvent.press(activate);

    expect(
      await screen.findByText(
        'Os avisos chegam a este aparelho enquanto você estiver nesta conta.',
      ),
    ).toBeTruthy();
    expect(device.register).toHaveBeenCalledTimes(1);
    expect(devices).toEqual([{ platform: 'android', token: 'token-fcm' }]);
  });

  it('turns the device off', async () => {
    let devices: DeviceSubscription[] = [];
    await renderApp(<ProfileScreen />, {
      pushDevice: fakePushDevice(),
      setup: async (mock) => {
        devices = withAndroidPush(mock);
        devices.push({ platform: 'android', token: 'token-fcm' });
      },
    });

    await fireEvent.press(await screen.findByRole('button', { name: 'Desativar neste aparelho' }));

    expect(await screen.findByText('Os avisos não chegam a este aparelho.')).toBeTruthy();
    expect(devices).toEqual([]);
  });

  it('explains a refused permission, and the person can try again', async () => {
    await renderApp(<ProfileScreen />, {
      pushDevice: fakePushDevice({ ok: false, failure: 'denied' }),
      setup: async (mock) => void withAndroidPush(mock),
    });

    await fireEvent.press(await screen.findByRole('button', { name: 'Ativar neste aparelho' }));

    expect(
      await screen.findByText(
        'Sem a permissão de notificações, os avisos não chegam. Você pode tentar de novo.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ativar neste aparelho' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Abrir configurações' })).toBeNull();
  });

  it('opens the settings when the system no longer asks', async () => {
    const device = fakePushDevice({ ok: false, failure: 'blocked' });
    await renderApp(<ProfileScreen />, {
      pushDevice: device,
      setup: async (mock) => void withAndroidPush(mock),
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'Ativar neste aparelho' }));

    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir configurações' }));

    expect(device.openSettings).toHaveBeenCalled();
  });
});
