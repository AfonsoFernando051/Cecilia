import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';

test('an address that does not exist says so in Portuguese and leads back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  const response = await page.goto('/plans');

  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle('Tela não encontrada · Cecília');
  await expect(page.getByRole('heading', { level: 1, name: 'Tela não encontrada' })).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);
  await page.screenshot({ path: test.info().outputPath('not-found.png') });
  await page.getByRole('link', { name: 'Ir para o início' }).click();
  await expect(page).not.toHaveURL(/plans/);
});
