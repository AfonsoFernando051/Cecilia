import { expect, test } from '@playwright/test';
import { check } from './accessible';
import { copiesOnDevice, joinMinistry, publishSetlistAndInvite, signUp } from './journeys';
import { cutApi, restoreApi } from './network';

test('reconnecting erases the copy of a member who was removed meanwhile (DEM-021, BR12)', async ({
  page,
  browser,
}) => {
  const unique = `${Date.now()}`;
  await page.setViewportSize({ width: 1440, height: 900 });

  // A coordenação publica um repertório e convida o músico.
  await signUp(page, 'Coordenadora E2E', `sync-coord-${unique}@example.test`);
  const code = await publishSetlistAndInvite(page, {
    ministry: 'Coro da conferência',
    eventTitle: 'Missa conferida',
    date: '2027-01-10',
  });

  // O músico entra e baixa o repertório no aparelho dele.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const musician = await context.newPage();
  await signUp(musician, 'Músico E2E', `sync-musico-${unique}@example.test`);
  await joinMinistry(musician, code);
  await musician.goto('/downloads');
  await musician.getByRole('button', { name: 'Baixar repertório' }).click();
  await expect(musician.getByText(/Baixado · revisão 1/)).toBeVisible();
  expect(await copiesOnDevice(musician)).toBe(1);

  // Sem conexão com a API, a cópia do aparelho continua aberta e nenhum aviso aparece.
  await cutApi(musician.context());
  await musician.goto('/');
  await musician.getByRole('link', { name: 'Abrir as cópias deste aparelho' }).click();
  await expect(musician.getByText('Missa conferida')).toBeVisible();
  const notices = musician.getByRole('region', { name: 'Avisos sobre cópias offline' });
  await expect(notices).toHaveCount(0);

  // Enquanto isso, a coordenação remove o músico do ministério.
  await page.reload();
  await page.getByRole('button', { name: 'Remover Músico E2E' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remover membro' }).click();
  await expect(page.getByRole('button', { name: 'Remover Músico E2E' })).toHaveCount(0);

  // A conexão volta: o app confere, apaga a cópia e avisa a pessoa.
  await restoreApi(musician.context());
  await musician.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(notices).toContainText(
    'Seu acesso a "Missa conferida" foi retirado. A cópia foi apagada deste aparelho.',
  );
  await expect(musician.getByText('Nenhuma cópia neste aparelho')).toBeVisible();
  await check(musician, 'copy-notice', 1440);
  expect(await copiesOnDevice(musician)).toBe(0);

  await context.close();
});
