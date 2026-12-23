import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';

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

      const violations = await axeViolations(page);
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

/**
 * A seta do navegador fica colada à borda direita, mais perto dela que o texto da esquerda. A do
 * app fica à mesma distância do texto e acompanha o claro e o escuro.
 */
for (const theme of ['light', 'dark'] as const) {
  test(`draws the select arrow as far from the edge as the text in ${theme} mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/design-system');
    await expect(page.locator('html')).toHaveClass(theme);

    const arrow = await page.getByLabel('Tom da prévia').evaluate((select) => {
      const style = getComputedStyle(select);
      const probe = document.body.appendChild(document.createElement('div'));
      probe.style.backgroundPosition = `right ${style.paddingLeft} center`;
      const alignedWithText = getComputedStyle(probe).backgroundPositionX;
      probe.remove();
      return {
        appearance: style.appearance,
        image: style.backgroundImage,
        repeat: style.backgroundRepeat,
        positionX: style.backgroundPositionX,
        alignedWithText,
        size: style.backgroundSize,
        paddingRight: Number.parseFloat(style.paddingRight),
      };
    });

    expect(arrow.appearance).toBe('none');
    expect(arrow.image).toContain(theme === 'light' ? '5E5E66' : 'A6A6AB');
    expect(arrow.repeat).toBe('no-repeat');
    expect(arrow.positionX).toBe(arrow.alignedWithText);
    expect(arrow.size).toBe('20px 20px');
    // O texto não corre por baixo da seta: 12 px de margem, 20 de seta e 8 de folga.
    expect(arrow.paddingRight).toBeGreaterThanOrEqual(40);
  });
}
