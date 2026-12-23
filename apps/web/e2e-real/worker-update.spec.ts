import { expect, test, type Page } from '@playwright/test';
import { cutNetwork, serverBackToNormal } from './network';

test.afterEach(serverBackToNormal);

const shellNames = (page: Page) =>
  page.evaluate(async () =>
    (await caches.keys()).filter((name) => name.startsWith('missa-offline-shell-')).sort(),
  );

test('a web update keeps open tabs working and enables the tuner offline after they close', async ({
  page,
  context,
  browserName,
}) => {
  // Documento da mesma origem sem a inicialização automática do Next.
  await page.goto('/api/v1/health/ready');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/offline-worker.js?release=previous&tuner=off');
    await navigator.serviceWorker.ready;
  });
  const previous = 'missa-offline-shell-previous';
  await expect.poll(() => shellNames(page)).toEqual([previous]);
  expect(await page.evaluate(async () => !!(await caches.match('/tuner')))).toBe(false);

  const updated = await context.newPage();
  await updated.goto('/tuner');
  await expect(updated.getByRole('heading', { level: 1, name: 'Afinador' })).toBeVisible();
  await expect
    .poll(() =>
      updated.evaluate(
        async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state,
      ),
    )
    .toBe('installed');
  const release = await updated.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    if (!registration.waiting) throw new Error('A nova versão não aguardou o fechamento das abas.');
    return new URL(registration.waiting.scriptURL).searchParams.get('release');
  });
  expect(release).toBeTruthy();
  const current = 'missa-offline-shell-' + release;
  await expect.poll(() => shellNames(page)).toEqual([previous, current].sort());
  expect(
    await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.scriptURL),
  ).toContain('release=previous');
  await updated.close();
  await page.close();
  // A própria aba de verificação pode ser controlada pela versão antiga.
  // Feche cada tentativa para liberar o último cliente antes da próxima consulta.
  await expect
    .poll(async () => {
      const probe = await context.newPage();
      try {
        await probe.goto('/api/v1/health/ready');
        return await shellNames(probe);
      } finally {
        await probe.close();
      }
    })
    .toEqual([current]);

  const next = await context.newPage();
  await next.goto('/api/v1/health/ready');
  const active = await next.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return registration.active?.scriptURL;
  });
  expect(new URL(active ?? '').searchParams.get('release')).toBe(release);
  expect(
    await next.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
  ).toBe(1);
  await cutNetwork(context, browserName);
  await next.goto('/tuner');
  await expect(next.getByRole('heading', { level: 1, name: 'Afinador' })).toBeVisible();
  expect(await next.evaluate(async () => !!(await caches.match('/tuner-worklet.js')))).toBe(true);
});
