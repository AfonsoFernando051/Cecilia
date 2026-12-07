import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { useDemoClock } from './demo-clock';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const PALETTES = [
  { label: 'Verde vivo', name: 'green', light: '#157347', dark: '#4ACB8B' },
  { label: 'Azul-petróleo', name: 'teal', light: '#0B6E8A', dark: '#4FC3E0' },
  { label: 'Clássico', name: 'classic', light: '#243B32', dark: '#A8C8B4' },
  { label: 'Laranja quente', name: 'orange', light: '#C2410C', dark: '#FF8A4C' },
];

for (const { width, theme } of [
  { width: 390, theme: 'light' },
  { width: 1440, theme: 'dark' },
] as const) {
  test(`chooses the colors at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const primary = () =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--mm-primary').trim(),
      );

    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    await page
      .getByRole('navigation', { name: width >= 1024 ? 'Principal' : 'Seções' })
      .getByRole('link', { name: 'Perfil' })
      .click();
    await page.getByLabel('Tema do aplicativo').selectOption(theme);

    for (const palette of PALETTES) {
      await page.getByRole('radio', { name: palette.label }).check();
      await expect(page.locator('html')).toHaveAttribute('data-palette', palette.name);
      expect(await primary()).toBe(palette[theme]);
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(violations, palette.name).toEqual([]);
      await page.screenshot({
        path: test.info().outputPath(`profile-${palette.name}-${theme}-${width}.png`),
        fullPage: true,
      });
    }

    // A escolha volta depois de recarregar, junto com o claro ou escuro.
    await page.getByRole('radio', { name: 'Verde vivo' }).check();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-palette', 'green');
    await expect(page.locator('html')).toHaveClass(theme);
    expect(await primary()).toBe(theme === 'light' ? '#157347' : '#4ACB8B');
  });
}
