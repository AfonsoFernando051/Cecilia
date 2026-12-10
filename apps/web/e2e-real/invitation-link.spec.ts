import { expect, test } from '@playwright/test';
import { PASSWORD, signUp } from './journeys';

test('accepts a ministry invite from a signed-in session and after signing up', async ({
  page,
  browser,
  baseURL,
}) => {
  const unique = Date.now();
  await signUp(page, 'Coordenação', `coord-link-${unique}@example.test`);
  await page.goto('/ministries/join');
  await page.getByLabel('Nome do ministério').fill('Coro do convite');
  await page.getByRole('button', { name: 'Criar ministério' }).click();
  await expect(page.getByRole('main').getByText(/^Coro do convite ·/)).toBeVisible();
  await page.getByRole('link', { name: 'Ministério', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Coro do convite' })).toBeVisible();

  async function issue() {
    const response = page.waitForResponse(
      (reply) => reply.url().endsWith('/invitations') && reply.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Gerar convite' }).click();
    const issued = await response;
    expect(issued.ok()).toBe(true);
    const { code } = (await issued.json()) as { code: string };
    const expectedLink = new URL(`/invite#code=${encodeURIComponent(code)}`, page.url()).href;
    const input = page.getByRole('textbox', { name: 'Link do convite' });
    await expect(input).toHaveValue(expectedLink);
    return input.inputValue();
  }

  const existingLink = await issue();
  await expect(page.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
    'href',
    /^https:\/\/wa.me/,
  );
  await expect(page.getByRole('link', { name: 'Telegram' })).toHaveAttribute(
    'href',
    /^https:\/\/t.me/,
  );
  const existing = await browser.newPage({ baseURL });
  await signUp(existing, 'Músico', `existing-link-${unique}@example.test`);
  await existing.goto(existingLink);
  await expect(existing.getByRole('main').getByText(/^Coro do convite ·/)).toBeVisible();
  await existing.close();

  const newLink = await issue();
  expect(newLink).not.toBe(existingLink);
  const guest = await browser.newPage({ baseURL });
  await guest.goto(newLink);
  await expect(guest.getByText('Entre ou crie uma conta para aceitar o convite.')).toBeVisible();
  await guest.getByRole('button', { name: 'Criar conta' }).click();
  await guest.getByLabel('Nome').fill('Nova musicista');
  await guest.getByLabel('E-mail').fill(`new-link-${unique}@example.test`);
  await guest.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await guest.getByLabel('Confirme a senha', { exact: true }).fill(PASSWORD);
  await guest.getByRole('button', { name: 'Criar conta' }).click();
  await expect(guest.getByRole('main').getByText(/^Coro do convite ·/)).toBeVisible();
  await guest.close();

  const other = await browser.newPage({ baseURL });
  await signUp(other, 'Outro músico', `used-link-${unique}@example.test`);
  await other.goto(newLink);
  await expect(other.getByRole('main').getByRole('alert')).toContainText(/utilizado|usado/i);
  await other.close();
});
