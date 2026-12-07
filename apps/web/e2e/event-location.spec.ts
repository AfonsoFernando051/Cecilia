import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { useDemoClock } from './demo-clock';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const PARISH_HALL = 'Salão paroquial (fictício)';

for (const { width, theme } of [
  { width: 390, theme: 'dark' },
  { width: 1440, theme: 'light' },
] as const) {
  test(`reuses a place of the ministry at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    await page.getByRole('link', { name: 'Novo evento' }).click();

    const field = page.getByRole('combobox', { name: 'Local' });
    await field.fill('salao');
    const option = page.getByRole('option', { name: PARISH_HALL });
    await expect(option).toBeVisible();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.screenshot({
      path: test.info().outputPath(`event-location-${theme}-${width}.png`),
      fullPage: true,
    });

    // O clique não pode ser perdido quando o campo perde o foco.
    await option.click();
    await expect(field).toHaveValue(PARISH_HALL);
    await expect(page.getByRole('listbox')).toHaveCount(0);

    // Pelo teclado, passar para outro campo fecha a lista.
    await field.fill('matriz');
    await expect(page.getByRole('listbox', { name: 'Locais já usados' })).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('listbox')).toHaveCount(0);

    await field.fill('Capela Santa Luzia (fictícia)');
    await page.getByLabel('Título').fill('Missa de teste');
    await page.getByLabel('Data').fill('2026-12-20');
    await page.getByRole('button', { name: 'Criar evento' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Missa de teste' })).toBeVisible();
    await expect(page.getByText(/Capela Santa Luzia \(fictícia\)/)).toBeVisible();
  });
}
