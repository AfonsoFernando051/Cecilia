import { expect, test } from '@playwright/test';
import { check } from './accessible';
import { signUp } from './journeys';

test('vocal exercises are reachable by keyboard on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await signUp(page, 'Voz de teste', `vocal-${Date.now()}@example.test`);
  await page.goto('/vocal');
  await expect(page.getByRole('heading', { level: 1, name: 'Treino vocal' })).toBeVisible();
  await check(page, 'vocal', 320);
  const siren = page.getByRole('link', { name: /Sirene/ });
  await siren.focus();
  await expect(siren).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/vocal\/siren$/);
  await expect(page.getByRole('heading', { level: 1, name: /Sirene/ })).toBeVisible();
  await check(page, 'siren', 320);
});
