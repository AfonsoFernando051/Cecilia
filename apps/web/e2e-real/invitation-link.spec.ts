import { expect, test, type Page } from '@playwright/test';
import { check } from './accessible';
import { expectActiveSpace, PASSWORD, signUp } from './journeys';

const INVITED = 'Você recebeu um convite para entrar em Coro do convite.';
const confirm = (page: Page) => page.getByRole('button', { name: 'Entrar no ministério' }).click();

test('one link admits many people, each one after confirming, until it is revoked', async ({
  page,
  browser,
  baseURL,
}) => {
  const unique = Date.now();
  await signUp(page, 'Coordenação', `coord-link-${unique}@example.test`);
  await page.goto('/ministries/join');
  await page.getByLabel('Nome do ministério').fill('Coro do convite');
  await page.getByRole('button', { name: 'Criar ministério' }).click();
  await expectActiveSpace(page, 'Coro do convite');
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

  const link = await issue();
  await expect(page.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
    'href',
    /^https:\/\/wa.me/,
  );
  await expect(page.getByRole('link', { name: 'Telegram' })).toHaveAttribute(
    'href',
    /^https:\/\/t.me/,
  );
  await expect(page.getByRole('list', { name: 'Convites' })).toContainText('não vence');

  // Quem já tem conta vê o convite e pode deixar para depois: nada muda.
  const existingContext = await browser.newContext({ baseURL });
  const existing = await existingContext.newPage();
  await signUp(existing, 'Músico', `existing-link-${unique}@example.test`);
  await existing.goto(link);
  await expect(existing.getByText(INVITED)).toBeVisible();
  await expect(existing.getByText('Seu papel será Músicos.')).toBeVisible();
  for (const width of [360, 1280]) {
    await existing.setViewportSize({ width, height: 900 });
    await check(existing, 'invitation', width);
  }
  await existing.getByRole('button', { name: 'Agora não' }).click();
  await expectActiveSpace(existing, 'Meu espaço');

  // O mesmo link, aberto de novo, ainda serve.
  await existing.goto(link);
  await confirm(existing);
  await expectActiveSpace(existing, 'Coro do convite');
  await existing.goto(link);
  await expect(existing.getByText('Você já participa de Coro do convite.')).toBeVisible();
  await existingContext.close();

  // Quem ainda não tem conta cria uma, e o convite espera.
  const guest = await browser.newPage({ baseURL });
  await guest.goto(link);
  await expect(guest.getByText('Entre ou crie uma conta para aceitar o convite.')).toBeVisible();
  await guest.getByRole('button', { name: 'Criar conta' }).click();
  await guest.getByLabel('Nome').fill('Nova musicista');
  await guest.getByLabel('E-mail').fill(`new-link-${unique}@example.test`);
  await guest.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await guest.getByLabel('Confirme a senha', { exact: true }).fill(PASSWORD);
  await guest.getByRole('button', { name: 'Criar conta' }).click();
  await expect(guest.getByText(INVITED)).toBeVisible();
  await confirm(guest);
  await expectActiveSpace(guest, 'Coro do convite');
  await guest.close();

  await page.getByRole('button', { name: /^Revogar convite para Músicos/ }).click();
  await expect(page.getByText('Convite revogado.')).toBeVisible();
  const late = await browser.newPage({ baseURL });
  await signUp(late, 'Outro músico', `late-link-${unique}@example.test`);
  await late.goto(link);
  await expect(late.getByRole('main').getByRole('alert')).toContainText('foi revogado');
  await expect(late.getByRole('button', { name: 'Entrar no ministério' })).toHaveCount(0);
  await late.close();
});
