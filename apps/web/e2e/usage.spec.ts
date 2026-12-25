import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';

for (const { width, theme } of [
  { width: 360, theme: 'light' },
  { width: 1440, theme: 'dark' },
  { width: 1440, theme: 'light' },
] as const) {
  test(`how much the app is used, at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/sign-in');
    // Carla administra a plataforma.
    await page.getByRole('button', { name: /Carla/ }).click();
    await expect(page).toHaveURL('/');
    if (width < 1024) await page.getByRole('link', { name: 'Perfil' }).click();
    await page.getByRole('link', { name: 'Uso', exact: true }).click();

    await expect(page.getByRole('table', { name: 'Uso por semana' })).toBeVisible();
    const chart = page.getByRole('figure', { name: 'Repertórios publicados' });
    await chart
      .getByTestId(/^setlistsPublished-/)
      .nth(10)
      .hover();
    await expect(chart.getByText(/^Semana de \d\d\/\d\d: \d+$/)).toBeVisible();
    // Quem rola é a tabela, não a página.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    expect(await axeViolations(page)).toEqual([]);
    await page.screenshot({
      path: test.info().outputPath(`usage-${theme}-${width}.png`),
      fullPage: true,
    });
  });
}
