/** ADR-023 com a API real: o calendário calculado aparece, identificado como não revisado. */
import { expect, test } from '@playwright/test';
import { check } from './accessible';
import { signUp } from './journeys';

test('the computed calendar is shown for a chosen day, saying it was not reviewed', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date('2026-12-07T12:00:00Z'));
  await signUp(page, 'Pessoa do calendário', `calendario-${Date.now()}@example.test`);
  await page.goto('/ministries/join');
  await page.getByLabel('Nome do ministério').fill('Coro do calendário');
  await page.getByRole('button', { name: 'Criar ministério' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();

  await page.goto('/calendar');
  await expect(page.getByText(/Calculado e ainda não revisado/).first()).toBeVisible();
  await page.getByRole('button', { name: /3º Domingo do Advento/ }).click();

  const details = page.getByRole('region', { name: /Detalhes de/ });
  await expect(details).toContainText('3º Domingo do Advento');
  await expect(details).toContainText('Advento · Cor litúrgica: rosa');
  await check(page, 'calendar', 390);
});
