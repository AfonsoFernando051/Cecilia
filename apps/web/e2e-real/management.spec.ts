/**
 * DEM-026 com dados reais: o que a coordenação muda aparece na conta do músico. Troca de papel
 * muda o que ele pode fazer; cancelar um evento aparece para ele.
 */
import { expect, test } from '@playwright/test';
import { check } from './accessible';
import { joinMinistry, signUp } from './journeys';

test('a role change and a cancelled event reach another account (DEM-026)', async ({
  page,
  browser,
}) => {
  const unique = `${Date.now()}`;
  await page.setViewportSize({ width: 1440, height: 900 });
  await signUp(page, 'Coordenadora E2E', `gestao-coord-${unique}@example.test`);
  await page.goto('/ministries/join');
  await page.getByLabel('Nome do ministério').fill('Coro da gestão');
  await page.getByRole('button', { name: 'Criar ministério' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
  await page.goto('/events/new');
  await page.getByLabel('Título').fill('Missa da gestão');
  await page.getByLabel('Data').fill('2027-02-14');
  await page.getByLabel('Local').fill('Matriz');
  await page.getByRole('button', { name: 'Criar evento' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Missa da gestão' })).toBeVisible();
  const eventUrl = page.url();
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link', { name: 'Ministério' })
    .click();
  await page.getByRole('button', { name: 'Gerar convite' }).click();
  const code = (await page.locator('code').first().innerText()).trim();

  // O músico entra e vê o evento sem poder editá-lo.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const guest = await context.newPage();
  await signUp(guest, 'Músico da gestão', `gestao-musico-${unique}@example.test`);
  await joinMinistry(guest, code);
  await guest.goto(eventUrl);
  await expect(guest.getByRole('heading', { level: 1, name: 'Missa da gestão' })).toBeVisible();
  await expect(guest.getByRole('link', { name: 'Editar evento' })).toHaveCount(0);

  // A coordenação promove o músico: ele passa a poder editar.
  await page.reload();
  const role = page.getByLabel('Papel de Músico da gestão');
  await role.selectOption({ label: 'Coordenação' });
  await expect(role).toHaveValue(/.+/);
  await expect(role.locator('option:checked')).toHaveText('Coordenação');
  await check(page, 'members', 1440);
  await guest.reload();
  await expect(guest.getByRole('link', { name: 'Editar evento' })).toBeVisible();

  // A coordenação cancela o evento: o músico vê o cancelamento.
  await page.goto(eventUrl);
  await page.getByRole('button', { name: 'Mais ações do evento' }).click();
  await page.getByRole('button', { name: 'Cancelar evento' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar cancelamento' }).click();
  await expect(page.getByText('Cancelado')).toBeVisible();
  await guest.reload();
  await expect(guest.getByText('Cancelado')).toBeVisible();
  await check(guest, 'cancelled-event', 1440);

  await context.close();
});
