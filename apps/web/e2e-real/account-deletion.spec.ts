/**
 * ADR-022 com dados reais: pedir a exclusão pelo perfil, cair na página pública e desfazer o
 * pedido entrando de novo.
 */
import { expect, test } from '@playwright/test';
import { check } from './accessible';
import { PASSWORD, signUp } from './journeys';

test('asking to delete the account ends the session, and signing in again undoes it', async ({
  page,
}) => {
  const email = `exclusao-${Date.now()}@example.test`;
  await page.setViewportSize({ width: 390, height: 844 });
  await signUp(page, 'Pessoa que sai', email);
  await page.goto('/ministries/join');
  await page.getByLabel('Nome do ministério').fill('Coro da exclusão');
  await page.getByRole('button', { name: 'Criar ministério' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();

  await page.goto('/profile');
  await page.getByRole('button', { name: 'Excluir minha conta' }).click();
  const dialog = page.getByRole('dialog', { name: 'Excluir minha conta' });
  await dialog.getByLabel('Sua senha', { exact: true }).fill('senha-que-nao-e-a-dela');
  await dialog.getByRole('button', { name: 'Excluir minha conta' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Senha incorreta.');
  await dialog.getByLabel('Sua senha', { exact: true }).fill(PASSWORD);
  await dialog.getByRole('button', { name: 'Excluir minha conta' }).click();

  await expect(page).toHaveURL(/\/delete-account\?requested=1$/);
  await expect(page.getByRole('status')).toContainText('Pedido registrado');
  await check(page, 'delete-account', 390);
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/sign-in/);

  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
  await page.goto('/profile');
  const ministry = page
    .getByRole('list', { name: 'Meus ministérios' })
    .getByRole('link', { name: /Coro da exclusão/ });
  await expect(ministry).toContainText('Coordenação · 1 membro');
});
