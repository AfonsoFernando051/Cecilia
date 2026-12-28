/** O tour do Início percorre as seções sem cobrir o que destaca, no celular e no computador. */
import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from './axe';
import { useDemoClock } from './demo-clock';

// Já viu a apresentação, mas não o tour.
test.use({
  storageState: {
    cookies: [],
    origins: [
      {
        origin: 'http://127.0.0.1:3100',
        localStorage: [{ name: '@app:onboarding:welcome:v1', value: 'seen' }],
      },
    ],
  },
});

const STEPS = 12;

async function expectClearView(page: Page) {
  const size = page.viewportSize();
  const ring = await page.getByTestId('home-tour-ring').boundingBox();
  const panel = await page.getByTestId('home-tour-panel').boundingBox();
  if (!size || !ring || !panel) throw new Error('The tour is not on the screen');
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.y).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(size.width);
  expect(panel.y + panel.height).toBeLessThanOrEqual(size.height);
  if (ring.width === 0) return;
  expect(ring.y + 4).toBeGreaterThanOrEqual(0);
  expect(ring.y + ring.height - 4).toBeLessThanOrEqual(size.height);
  const apart =
    panel.x >= ring.x + ring.width ||
    panel.x + panel.width <= ring.x ||
    panel.y >= ring.y + ring.height ||
    panel.y + panel.height <= ring.y;
  expect(apart).toBe(true);
}

for (const [width, height] of [
  [320, 568],
  [360, 640],
  // Celular deitado.
  [740, 360],
  [390, 844],
  [1024, 768],
  [1440, 860],
] as const) {
  test(`the home tour shows each section at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Carla Souza/ }).click();
    const dialog = page.getByRole('dialog');

    for (let step = 1; step <= STEPS; step += 1) {
      await expect(dialog).toHaveAccessibleName(new RegExp(`^Passo ${step} de ${STEPS} `));
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
      await expect(async () => expectClearView(page)).toPass({ timeout: 5_000 });
      const forward = step === 1 ? 'Começar' : step === STEPS ? 'Concluir' : 'Próximo';
      await expect(dialog.getByRole('button', { name: forward })).toBeInViewport({ ratio: 1 });
      expect(await axeViolations(page)).toEqual([]);
      await page.screenshot({ path: test.info().outputPath(`step-${step}.png`) });
      if (step < STEPS) await dialog.getByRole('button', { name: forward }).click();
    }
    await dialog.getByRole('link', { name: 'Buscar músicas' }).click();
    await expect(page).toHaveURL(/\/songs$/);
    // A sessão da demonstração não resiste a recarregar.
    await page.getByRole('link', { name: 'Início', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Rever tour' })).toBeVisible();
    await expect(dialog).toHaveCount(0);
  });
}
