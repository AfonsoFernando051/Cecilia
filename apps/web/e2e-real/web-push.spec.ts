/**
 * BR45 no navegador, contra a API real: ativar, renovar e desativar os avisos neste navegador, sair
 * da conta, site bloqueado e, no Chromium, a notificação mostrada pelo service worker. O serviço de
 * push do navegador é de mentira: as jornadas não dependem do Google, da Mozilla ou da Apple. O
 * envio do servidor, cifrado e assinado, é testado em `backend/test/web-push.integration.test.ts`.
 */
import { createECDH, randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { check } from './accessible';
import { PASSWORD, openNotifications, signOut, signUp } from './journeys';

const API = '/api/v1/push/subscriptions/current';

/** Chaves que cifram de verdade, como o navegador as geraria: o servidor as confere. */
function subscriptionKeys() {
  const receiver = createECDH('prime256v1');
  return {
    p256dh: receiver.generateKeys().toString('base64url'),
    auth: randomBytes(16).toString('base64url'),
  };
}

/** O serviço de push e a permissão do navegador, iguais nos três motores. */
async function fakeBrowserPush(page: Page, answer: NotificationPermission) {
  await page.addInitScript(
    ({ answer: given, keys }) => {
      // A permissão vale para o site: sobrevive a recarregar, como no navegador.
      const ASKED = 'e2e:notifications-asked';
      const permission = () =>
        given === 'denied' ? 'denied' : localStorage.getItem(ASKED) ? given : 'default';
      const notification = {
        get permission() {
          return permission();
        },
        requestPermission() {
          localStorage.setItem(ASKED, String(Number(localStorage.getItem(ASKED) ?? 0) + 1));
          return Promise.resolve(permission());
        },
      };
      let current: unknown = null;
      const manager = {
        getSubscription: () => Promise.resolve(current),
        subscribe: ({ applicationServerKey }: { applicationServerKey: string }) => {
          const base64 = applicationServerKey.replace(/-/g, '+').replace(/_/g, '/');
          const key = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0));
          current = {
            options: { applicationServerKey: key.buffer },
            unsubscribe: () => Promise.resolve(true),
            toJSON: () => ({
              endpoint: `https://fcm.googleapis.com/fcm/send/e2e-${crypto.randomUUID()}`,
              keys,
            }),
          };
          return Promise.resolve(current);
        },
      };
      for (const [name, value] of Object.entries({
        Notification: notification,
        PushManager: manager,
      })) {
        Object.defineProperty(window, name, { configurable: true, value });
      }
      Object.defineProperty(ServiceWorkerRegistration.prototype, 'pushManager', {
        configurable: true,
        get: () => manager,
      });
    },
    { answer, keys: subscriptionKeys() },
  );
}

const block = (page: Page) => page.getByRole('region', { name: 'Avisos neste navegador' });
// Nome exato: sem ele, "Ativar…" também acha "Desativar…", e a espera não espera nada.
const activate = (page: Page) =>
  block(page).getByRole('button', { name: 'Ativar neste navegador', exact: true });
const deactivate = (page: Page) =>
  block(page).getByRole('button', { name: 'Desativar neste navegador' });
const timesAsked = (page: Page) =>
  page.evaluate(() => Number(localStorage.getItem('e2e:notifications-asked') ?? 0));
const activeInServer = async (page: Page) =>
  ((await (await page.request.get(API)).json()) as { active: boolean }).active;

test('this browser is turned on by the person, renewed on opening and off after signing out', async ({
  page,
}) => {
  const email = `navegador-${Date.now()}@example.test`;
  await page.setViewportSize({ width: 390, height: 844 });
  await fakeBrowserPush(page, 'granted');
  await signUp(page, 'Pessoa do navegador', email);
  await openNotifications(page);

  // Nada é pedido antes do clique (BR45).
  await expect(block(page).getByRole('status')).toContainText('não chegam a este navegador');
  expect(await timesAsked(page)).toBe(0);
  expect(await activeInServer(page)).toBe(false);
  await check(page, 'browser-reminders-off', 390);

  await activate(page).click();
  await expect(deactivate(page)).toBeVisible();
  await expect(block(page).getByRole('status')).toContainText('chegam a este navegador enquanto');
  expect(await timesAsked(page)).toBe(1);
  expect(await activeInServer(page)).toBe(true);
  await check(page, 'browser-reminders-on', 390);

  // Ao abrir de novo, a web manda a inscrição, que pode ter mudado, sem perguntar nada.
  const renewed = page.waitForResponse(
    (response) =>
      response.url().endsWith('/push/subscriptions/current') &&
      response.request().method() === 'PUT',
  );
  await page.reload();
  expect(await (await renewed).json()).toEqual({ active: true });
  await expect(deactivate(page)).toBeVisible();
  expect(await timesAsked(page)).toBe(1);

  await deactivate(page).click();
  await expect(activate(page)).toBeVisible();
  expect(await activeInServer(page)).toBe(false);

  // A ativação é da sessão: sair a desfaz, e a entrada seguinte começa sem avisos.
  await activate(page).click();
  await expect(deactivate(page)).toBeVisible();
  await signOut(page);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
  await openNotifications(page);
  await expect(activate(page)).toBeVisible();
  expect(await activeInServer(page)).toBe(false);
});

test('a blocked site explains how to allow the notifications, and the app goes on', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fakeBrowserPush(page, 'denied');
  await signUp(page, 'Pessoa do bloqueio', `bloqueio-${Date.now()}@example.test`);
  await openNotifications(page);

  await expect(block(page)).toContainText('bloqueadas neste navegador');
  await check(page, 'browser-reminders-blocked', 1440);
  await activate(page).click();
  await expect(block(page).getByRole('alert')).toContainText('ícone ao lado do endereço');
  expect(await timesAsked(page)).toBe(0);

  await page.goto('/calendar');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the service worker of the offline entry shows the reminder and opens the event', async ({
  page,
  context,
  browserName,
  baseURL,
}) => {
  test.skip(browserName !== 'chromium', 'só o Chromium entrega uma mensagem de push no teste');
  const origin = baseURL ?? '';
  await context.grantPermissions(['notifications'], { origin });
  await signUp(page, 'Pessoa do aviso', `aviso-${Date.now()}@example.test`);
  const devtools = await context.newCDPSession(page);
  const registration = new Promise<string>((resolve) => {
    devtools.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      const [first] = registrations;
      if (first) resolve(first.registrationId);
    });
  });
  await devtools.send('ServiceWorker.enable');
  const registrationId = await registration;
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  // Um só service worker: o da entrada offline, que continua guardando a página dela.
  expect(
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
  ).toBe(1);

  const [worker] = context.serviceWorkers();
  if (!worker) throw new Error('Faltou o service worker.');
  // O Chromium sem janela não mostra notificações: o teste guarda o que o worker pede para mostrar.
  await worker.evaluate(() => {
    const scope = globalThis as unknown as {
      shown: object[];
      registration: { showNotification(title: string, options: object): Promise<void> };
    };
    scope.shown = [];
    scope.registration.showNotification = async (title, options) => {
      scope.shown.push({ title, ...options });
    };
  });

  const eventId = crypto.randomUUID();
  await devtools.send('ServiceWorker.deliverPushMessage', {
    origin,
    registrationId,
    data: JSON.stringify({
      title: 'Missa das 10h (fictícia)',
      body: 'Começa em 1 hora.',
      eventId,
      kind: 'start',
    }),
  });

  const shown = () => worker.evaluate(() => (globalThis as unknown as { shown: object[] }).shown);
  await expect.poll(shown).toEqual([
    expect.objectContaining({
      title: 'Missa das 10h (fictícia)',
      body: 'Começa em 1 hora.',
      icon: '/icon.png',
      tag: `start:${eventId}`,
      data: { eventId },
    }),
  ]);
  const icon = await page.request.get('/icon.png');
  expect(icon.headers()['content-type']).toContain('image/png');

  // O clique não se simula: aqui o worker pede à aba o que pediria no clique.
  await worker.evaluate(async (id) => {
    const scope = globalThis as unknown as {
      clients: { matchAll(options: object): Promise<{ postMessage(message: unknown): void }[]> };
    };
    const [tab] = await scope.clients.matchAll({ type: 'window', includeUncontrolled: true });
    tab?.postMessage({ type: 'open-event', eventId: id });
  }, eventId);
  await page.waitForURL(`**/events/${eventId}`);
});
