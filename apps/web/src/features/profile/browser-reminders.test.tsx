import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { fakeApi } from '../../test/fake-api';
import { browserSubscription, fakePushDevice } from '../../test/fake-push-device';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
import { BrowserReminders } from './browser-reminders';
import { NotificationsScreen } from './profile-subscreens';

const ACTIVATE = 'Ativar neste navegador';
const DEACTIVATE = 'Desativar neste navegador';
const section = () => screen.findByRole('region', { name: 'Avisos neste navegador' });
const button = (name: string) => screen.findByRole<HTMLButtonElement>('button', { name });

/** O bloco no modo real, com um navegador e respostas da API escolhidos pelo teste. */
function open(
  browser: Parameters<typeof fakePushDevice>[0] = {},
  replies: Parameters<typeof fakeApi>[0] = {},
) {
  const { device } = fakePushDevice(browser);
  const send = fakeApi(replies);
  renderRealApp(<BrowserReminders />, { send }, { pushDevice: device });
  const requests = () =>
    send.mock.calls
      .map(([path, request]) => [request?.method ?? 'GET', path, request?.body] as const)
      .filter(([method]) => method !== 'GET');
  return { device, requests };
}

describe('Avisos neste navegador (BR45)', () => {
  it('opens the notifications screen, before the choices of the account', async () => {
    renderRealApp(<NotificationsScreen />, {}, { pushDevice: fakePushDevice().device });

    const reminders = await section();
    const account = await screen.findByRole('region', { name: 'Sua conta' });
    expect(reminders.compareDocumentPosition(account)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('asks for nothing until the person activates it, then says it is on', async () => {
    const user = userEvent.setup();
    const { device, requests } = open();
    const activate = await button(ACTIVATE);
    expect((await section()).textContent).toContain('Os avisos não chegam a este navegador.');
    expect(device.register).not.toHaveBeenCalled();

    await user.click(activate);

    await button(DEACTIVATE);
    expect(device.register).toHaveBeenCalledTimes(1);
    expect(requests()).toEqual([['POST', '/push/subscriptions', browserSubscription]]);
    expect((await section()).textContent).toContain(
      'Os avisos chegam a este navegador enquanto você estiver nesta conta.',
    );
  });

  it('turns this browser off', async () => {
    const user = userEvent.setup();
    const { requests } = open(
      {},
      { 'GET /push/subscriptions/current': { status: 200, body: { active: true } } },
    );

    await user.click(await button(DEACTIVATE));

    await button(ACTIVATE);
    expect(requests()).toEqual([['DELETE', '/push/subscriptions/current', undefined]]);
  });

  it('keeps the focus on the button, whose name changes', async () => {
    const user = userEvent.setup();
    open();
    const activate = await button(ACTIVATE);
    activate.focus();

    await user.keyboard('{Enter}');

    await waitFor(async () => expect(document.activeElement).toBe(await button(DEACTIVATE)));
  });

  it('explains from the start how to unblock the site', async () => {
    open({ refusal: 'blocked' });

    const reminders = await section();
    await within(reminders).findByText(/bloqueadas neste navegador.*ícone ao lado do endereço/);
    await button(ACTIVATE);
  });

  it('says the browser does not receive notifications, with nothing to activate', async () => {
    open({ refusal: 'unsupported' });

    const reminders = await section();
    await within(reminders).findByText(/Este navegador não recebe notificações\./);
    expect(within(reminders).queryByRole('button')).toBeNull();
  });

  it('alerts when the person refuses the permission, and lets them try again', async () => {
    const user = userEvent.setup();
    const { requests } = open({ answer: { ok: false, failure: 'denied' } });

    await user.click(await button(ACTIVATE));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Sem a permissão de notificações, os avisos não chegam. Você pode tentar de novo.',
    );
    expect(requests()).toEqual([]);
    expect((await button(ACTIVATE)).disabled).toBe(false);
  });

  it('does not say it is on when the server refuses', async () => {
    const user = userEvent.setup();
    open({}, { 'POST /push/subscriptions': { status: 500, body: undefined } });

    await user.click(await button(ACTIVATE));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não foi possível mudar os avisos neste navegador. Tente de novo.',
    );
    await button(ACTIVATE);
  });

  it('is not available in the demonstration', async () => {
    await renderApp(<BrowserReminders />);

    expect((await section()).textContent).toContain(
      'Os avisos por notificação ainda não estão disponíveis.',
    );
  });
});
