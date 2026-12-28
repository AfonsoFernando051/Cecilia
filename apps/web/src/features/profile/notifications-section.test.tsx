import { ApiError } from '@missa/api-client';
import type { AuthorizedRequests } from '@missa/api-client/http';
import { DEFAULT_NOTIFICATION_PREFERENCES, type NotificationPreferences } from '@missa/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeApi } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
import { NotificationsSection } from './notifications-section';
import { NotificationsScreen } from './profile-subscreens';

const SETLIST = 'Lembrar de publicar o repertório';
const START = 'Avisar antes do início';
const SAVE_FAILED = 'Não foi possível salvar a escolha. Tente de novo.';

const section = () => screen.findByRole('region', { name: 'Notificações' });
/** A seção com as escolhas já lidas do servidor. */
const ready = async () => {
  await screen.findByRole('switch', { name: SETLIST });
  return section();
};
const switchOf = (name: string) => screen.getByRole<HTMLInputElement>('switch', { name });
const choiceOf = (name: string) => screen.queryByRole('radiogroup', { name });
/** O texto da opção escolhida numa lista. */
const chosen = (name: string) =>
  choiceOf(name)?.querySelector<HTMLInputElement>('input:checked')?.closest('label')?.textContent;
const choose = async (user: ReturnType<typeof userEvent.setup>, group: string, option: string) => {
  const choice = choiceOf(group);
  if (!choice) throw new Error(`sem a escolha ${group}`);
  await user.click(within(choice).getByRole('radio', { name: option }));
};
const status = async () => within(await section()).getByRole('status');

describe('Notificações no Perfil da web (BR44)', () => {
  it('shows the choices of the account on the notifications screen, valid on every device', async () => {
    await renderApp(<NotificationsScreen />);

    const notifications = await screen.findByRole('region', { name: 'Sua conta' });
    expect(notifications.textContent).toContain(
      'Valem para a conta, em todos os aparelhos onde os avisos estiverem ativados.',
    );
  });

  it('shows both reminders on, with the default leads, for an account that never chose', async () => {
    await renderApp(<NotificationsSection />);
    await ready();

    expect(switchOf(SETLIST).checked).toBe(true);
    expect(chosen('Começar a lembrar')).toBe('3 dias antes');
    expect(chosen('Repetir')).toBe('Todo dia');
    expect(switchOf(START).checked).toBe(true);
    expect(chosen('Quando avisar')).toBe('1 hora antes');
  });

  it('turns the roster notices off and on, without asking when (BR60)', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<NotificationsSection />);
    await ready();
    const ROSTER = 'Avisar sobre a escala';
    expect(switchOf(ROSTER).checked).toBe(true);

    await user.click(switchOf(ROSTER));

    await waitFor(async () =>
      expect((await mock.client.notifications.preferences()).roster).toEqual({ enabled: false }),
    );
    expect(switchOf(ROSTER).checked).toBe(false);
  });

  it('offers only the leads and repetitions of the rules', async () => {
    await renderApp(<NotificationsSection />);
    await ready();
    const options = (name: string) =>
      Array.from(choiceOf(name)?.querySelectorAll('label') ?? [], (option) => option.textContent);

    expect(options('Começar a lembrar')).toEqual([
      '1 dia antes',
      '2 dias antes',
      '3 dias antes',
      '5 dias antes',
      '7 dias antes',
    ]);
    expect(options('Repetir')).toEqual(['Uma vez', 'A cada 12 horas', 'Todo dia', 'A cada 2 dias']);
    expect(options('Quando avisar')).toEqual([
      '15 minutos antes',
      '30 minutos antes',
      '1 hora antes',
      '2 horas antes',
      '3 horas antes',
      '1 dia antes',
    ]);
  });

  it('turns a reminder off for the whole account, by keyboard, and hides its choices', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<NotificationsSection />);
    await ready();

    switchOf(SETLIST).focus();
    await user.keyboard(' ');

    expect(switchOf(SETLIST).checked).toBe(false);
    expect(choiceOf('Começar a lembrar')).toBeNull();
    expect(choiceOf('Repetir')).toBeNull();
    expect((await status()).textContent).toBe('Escolha salva na sua conta.');
    expect((await mock.client.notifications.preferences()).setlist.enabled).toBe(false);
  });

  it('changes when the reminders go out and saves each choice', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<NotificationsSection />);
    await ready();

    await choose(user, 'Começar a lembrar', '7 dias antes');
    await choose(user, 'Repetir', 'Uma vez');
    await choose(user, 'Quando avisar', '15 minutos antes');

    await waitFor(async () =>
      expect(await mock.client.notifications.preferences()).toEqual({
        setlist: { enabled: true, leadDays: 7, repeatHours: null },
        start: { enabled: true, leadMinutes: 15 },
        roster: { enabled: true },
      }),
    );
    expect(chosen('Repetir')).toBe('Uma vez');
    expect((await status()).textContent).toBe('Escolha salva na sua conta.');
  });

  it('says in a sentence when each reminder goes out', async () => {
    const user = userEvent.setup();
    await renderApp(<NotificationsSection />);
    await ready();

    await choose(user, 'Começar a lembrar', '3 dias antes');
    await choose(user, 'Repetir', 'Todo dia');
    await choose(user, 'Quando avisar', '1 hora antes');

    expect(
      screen.getByText(
        'Você recebe o primeiro aviso 3 dias antes e depois todo dia, até publicar.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Você recebe um aviso 1 hora antes do início.')).toBeTruthy();

    await choose(user, 'Repetir', 'Uma vez');
    expect(screen.getByText('Você recebe um aviso 3 dias antes, uma vez só.')).toBeTruthy();
  });

  it('shows the choice at once and says it is saving while the server has not answered', async () => {
    const user = userEvent.setup();
    await renderApp(<NotificationsSection />, {
      setup: async (mock) => {
        mock.client.notifications.changePreferences = () => new Promise(() => {});
      },
    });
    await ready();

    await user.click(switchOf(START));

    expect(switchOf(START).checked).toBe(false);
    expect((await status()).textContent).toBe('Salvando…');
  });

  it.each([
    ['the server refuses', { failNext: 'server' as const }],
    ['the connection drops', { offline: true }],
  ])('goes back to what was saved and explains when %s', async (_, failure) => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<NotificationsSection />);
    await ready();
    mock.controls.set(failure);

    await user.click(switchOf(START));

    expect((await screen.findByRole('alert')).textContent).toBe(SAVE_FAILED);
    expect(switchOf(START).checked).toBe(true);
    expect(chosen('Quando avisar')).toBe('1 hora antes');
    expect((await status()).textContent).toBe('');
    mock.controls.set({ offline: false });
    expect(await mock.client.notifications.preferences()).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
  });

  it('says while it reads the choices', async () => {
    await renderApp(<NotificationsSection />, {
      setup: async (mock) => {
        mock.client.notifications.preferences = () => new Promise(() => {});
      },
    });

    const notifications = await section();

    expect(within(notifications).getByRole('status', { name: 'Carregando' })).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('gives the focus back to the switch when the choices under it go away (RNF04)', async () => {
    const user = userEvent.setup();
    let refuse: () => void = () => undefined;
    await renderApp(<NotificationsSection />, {
      setup: async ({ client }) => {
        await client.notifications.changePreferences({
          ...DEFAULT_NOTIFICATION_PREFERENCES,
          setlist: { ...DEFAULT_NOTIFICATION_PREFERENCES.setlist, enabled: false },
        });
        client.notifications.changePreferences = () =>
          new Promise((_, reject) => {
            refuse = () => reject(new ApiError('network'));
          });
      },
    });
    await ready();
    await user.click(switchOf(SETLIST));
    await user.tab();
    await screen.findByRole('radiogroup', { name: 'Começar a lembrar' });
    expect(choiceOf('Começar a lembrar')?.contains(document.activeElement)).toBe(true);

    refuse();

    expect(await screen.findByText(SAVE_FAILED)).toBeTruthy();
    expect(choiceOf('Começar a lembrar')).toBeNull();
    expect(document.activeElement).toBe(switchOf(SETLIST));
  });

  it('keeps the place of the announcement before there is something to say (RNF04)', async () => {
    const user = userEvent.setup();
    await renderApp(<NotificationsSection />);
    await ready();
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');

    await user.click(switchOf(START));

    await waitFor(() => expect(status.textContent).toBe('Escolha salva na sua conta.'));
    expect(status.isConnected).toBe(true);
  });

  it('says when it could not read the choices, and tries again', async () => {
    const user = userEvent.setup();
    await renderApp(<NotificationsSection />, {
      setup: async ({ client }) => {
        const read = client.notifications.preferences;
        client.notifications.preferences = () => {
          client.notifications.preferences = read;
          return Promise.reject(new ApiError('network'));
        };
      },
    });

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Não foi possível carregar as notificações.');
    expect(screen.queryByRole('switch')).toBeNull();

    await user.click(within(alert).getByRole('button', { name: 'Tentar de novo' }));

    await screen.findByRole('switch', { name: SETLIST });
    expect(switchOf(SETLIST).checked).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Notificações no modo real', () => {
  const stored: NotificationPreferences = {
    setlist: { enabled: false, leadDays: 7, repeatHours: null },
    start: { enabled: true, leadMinutes: 1440 },
    roster: { enabled: true },
  };

  /** A API de mentira devolve o que o pedido gravou, como o servidor. */
  const preferencesApi = (failSaving = false) => {
    let current = stored;
    const base = fakeApi();
    return vi.fn<AuthorizedRequests['send']>(async (path, request) => {
      if (path !== '/me/notification-preferences') return base(path, request);
      if (request?.method !== 'PUT') return { status: 200, body: current };
      if (failSaving) throw new ApiError('network');
      current = request.body as NotificationPreferences;
      return { status: 200, body: current };
    });
  };

  it('reads the account’s choices from the API, with no made-up value', async () => {
    renderRealApp(<NotificationsSection />, { send: preferencesApi() });
    await ready();

    expect(switchOf(SETLIST).checked).toBe(false);
    expect(choiceOf('Começar a lembrar')).toBeNull();
    expect(switchOf(START).checked).toBe(true);
    expect(chosen('Quando avisar')).toBe('1 dia antes');
  });

  it('saves a choice through the API', async () => {
    const user = userEvent.setup();
    const send = preferencesApi();
    renderRealApp(<NotificationsSection />, { send });
    await ready();

    await choose(user, 'Quando avisar', '2 horas antes');

    await waitFor(() =>
      expect(send).toHaveBeenCalledWith('/me/notification-preferences', {
        method: 'PUT',
        body: { ...stored, start: { enabled: true, leadMinutes: 120 } },
      }),
    );
    expect((await status()).textContent).toBe('Escolha salva na sua conta.');
  });

  it('keeps showing what the API has when saving fails', async () => {
    const user = userEvent.setup();
    renderRealApp(<NotificationsSection />, { send: preferencesApi(true) });
    await ready();

    await user.click(switchOf(SETLIST));

    expect((await screen.findByRole('alert')).textContent).toBe(SAVE_FAILED);
    expect(switchOf(SETLIST).checked).toBe(false);
  });
});
