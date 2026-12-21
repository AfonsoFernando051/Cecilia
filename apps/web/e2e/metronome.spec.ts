import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';

test('the metronome keeps the beat on the screen and learns the tempo from taps (BR55)', async ({
  page,
}) => {
  await page.goto('/metronome');
  await page.getByRole('button', { name: 'Começar' }).click();
  const now = page.locator('.metronome-beat[data-now]');
  await expect(now).toHaveCount(1);
  const beatNow = () =>
    page
      .locator('.metronome-beat')
      .evaluateAll((all) => all.findIndex((b) => 'now' in (b as HTMLElement).dataset));
  // Olha bem mais rápido que a batida: de segundo em segundo, o padrão, pularia sempre a mesma.
  const often = { intervals: [50] };
  await expect.poll(beatNow, often).toBe(2);
  await expect.poll(beatNow, often).toBe(0);
  await page.getByRole('button', { name: 'Parar' }).click();
  await expect(now).toHaveCount(0);

  const tap = page.getByRole('button', { name: 'Marcar com toques' });
  await tap.click();
  await page.waitForTimeout(500);
  await tap.click();
  // Dois toques a mais ou menos meio segundo: longe dos 80 de partida, sem exigir precisão do robô.
  await expect
    .poll(async () => Number.parseInt((await page.getByRole('status').innerText()).trim(), 10))
    .toBeGreaterThan(84);
});

test('the metronome fits every width in both themes, with no accessibility violation', async ({
  page,
}) => {
  for (const width of [320, 390, 768, 1440]) {
    for (const theme of ['light', 'dark'] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await page.goto('/metronome');
      await expect(page.locator('html')).toHaveClass(theme);
      await page.getByRole('button', { name: 'Começar' }).click();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0);
      expect(await axeViolations(page)).toEqual([]);
      await page.screenshot({ path: test.info().outputPath(`metronome-${width}-${theme}.png`) });
    }
  }
});
