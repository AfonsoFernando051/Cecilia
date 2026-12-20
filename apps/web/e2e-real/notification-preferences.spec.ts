/**
 * BR44 com dados reais: as escolhas dos avisos são da conta. Mudadas no Perfil, ficam no servidor,
 * voltam ao entrar de novo, e uma falha da API não as dá por salvas.
 */
import { expect, test, type Page } from '@playwright/test';
import { check } from './accessible';
import { PASSWORD, openNotifications, signOut, signUp } from './journeys';
import { cutApi, restoreApi } from './network';

const savedBy = (page: Page) =>
  page.waitForResponse(
    (response) =>
      response.url().endsWith('/me/notification-preferences') &&
      response.request().method() === 'PUT',
  );

test('the reminder choices are the account’s, and a failed save is not shown as saved', async ({
  page,
  context,
}) => {
  const email = `avisos-${Date.now()}@example.test`;
  await page.setViewportSize({ width: 390, height: 844 });
  await signUp(page, 'Pessoa dos avisos', email);
  await openNotifications(page);
  const notifications = page.getByRole('region', { name: 'Sua conta', exact: true });
  const setlist = notifications.getByRole('switch', { name: 'Lembrar de publicar o repertório' });
  const start = notifications.getByRole('switch', { name: 'Avisar antes do início' });
  const lead = notifications.getByRole('radiogroup', { name: 'Começar a lembrar' });
  const sevenDays = lead.getByRole('radio', { name: '7 dias antes', exact: true });
  const startLead = notifications.getByRole('radiogroup', { name: 'Quando avisar' });
  const status = notifications.getByRole('status');

  // Conta nova: os padrões da regra, vindos do servidor.
  await expect(setlist).toBeChecked();
  await expect(lead.getByRole('radio', { name: '3 dias antes', exact: true })).toBeChecked();
  await expect(start).toBeChecked();
  await expect(startLead.getByRole('radio', { name: '1 hora antes', exact: true })).toBeChecked();

  let saving = savedBy(page);
  await lead.getByText('7 dias antes', { exact: true }).click();
  await expect(sevenDays).toBeChecked();
  expect((await saving).status()).toBe(200);
  await expect(status).toHaveText('Escolha salva na sua conta.');
  saving = savedBy(page);
  await start.click();
  expect((await saving).status()).toBe(200);
  await expect(status).toHaveText('Escolha salva na sua conta.');
  await check(page, 'notification-preferences', 390);

  // Sem resposta da API, a tela volta ao que o servidor tem e diz que não salvou.
  await cutApi(context);
  await setlist.click();
  await expect(notifications.getByRole('alert')).toHaveText(
    'Não foi possível salvar a escolha. Tente de novo.',
  );
  await expect(setlist).toBeChecked();
  await expect(sevenDays).toBeChecked();
  await expect(status).toHaveText('');
  await restoreApi(context);

  // Noutra sessão, como noutro aparelho, as escolhas são as mesmas.
  await signOut(page);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
  await openNotifications(page);
  await expect(setlist).toBeChecked();
  await expect(sevenDays).toBeChecked();
  await expect(start).not.toBeChecked();
  await expect(startLead).toHaveCount(0);
});
