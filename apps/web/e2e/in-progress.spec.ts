/** BR18: o evento que está acontecendo tem grupo próprio, na cor da paleta escolhida. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { useDemoClock } from './demo-clock';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const PALETTES = ['orange', 'green', 'teal', 'classic'];

for (const { width, scheme } of [
  { width: 390, scheme: 'light' },
  { width: 1440, scheme: 'dark' },
] as const) {
  test(`highlights the mass happening now at ${width}px in ${scheme} mode`, async ({ page }) => {
    await useDemoClock(page);
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Olá, Ana' })).toBeVisible();

    // Meia hora depois do início da missa das 10h, sem recarregar: a demonstração datou os
    // eventos pelo relógio da abertura.
    await page.clock.setFixedTime(new Date('2026-12-06T10:30:00-03:00'));
    const section = page.getByRole('navigation', { name: width >= 1024 ? 'Principal' : 'Seções' });
    await section.getByRole('link', { name: 'Eventos' }).click();
    await section.getByRole('link', { name: 'Início' }).click();
    // As duas telas têm a lista: só medir depois que a do Início estiver no lugar.
    await expect(page.getByRole('heading', { level: 1, name: 'Olá, Ana' })).toBeVisible();

    const main = page.getByRole('main');
    const now = main.getByRole('list', { name: 'Em andamento' });
    await expect(now.getByRole('link', { name: /Missa das 10h/ })).toBeVisible();

    for (const palette of PALETTES) {
      await page.evaluate((name) => {
        document.documentElement.dataset.palette = name;
      }, palette);
      const colors = await now.evaluate((list) => ({
        border: getComputedStyle(list).borderTopColor,
        primary: (() => {
          const probe = document.body.appendChild(document.createElement('i'));
          probe.style.color = 'var(--mm-primary)';
          const color = getComputedStyle(probe).color;
          probe.remove();
          return color;
        })(),
      }));
      expect(colors.border, palette).toBe(colors.primary);
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(violations, palette).toEqual([]);
    }
    await page.screenshot({ path: test.info().outputPath(`home-in-progress-${width}.png`) });

    await section.getByRole('link', { name: 'Eventos' }).click();
    await expect(now.getByRole('link', { name: /Missa das 10h/ })).toBeVisible();
    await expect(
      main.getByRole('list', { name: 'Eventos anteriores' }).getByRole('link', {
        name: /6 de dezembro/,
      }),
    ).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  });
}
