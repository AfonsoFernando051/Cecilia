import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const width of [360, 390, 768, 1024, 1440]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`design system at ${width}px in ${theme} mode`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await page.goto('/design-system');
      await expect(page.locator('html')).toHaveClass(theme);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sistema de design');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

      await page.getByLabel('Tom da prévia').selectOption('D');
      await expect(page.getByText('D/A', { exact: true })).toBeVisible();

      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(violations).toEqual([]);

      if (width === 390 || width === 1440) {
        await page.screenshot({
          path: test.info().outputPath(`design-system-${theme}-${width}.png`),
          fullPage: true,
        });
      }
    });
  }
}
