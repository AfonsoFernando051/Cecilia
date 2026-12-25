/** RF10: os atalhos do Início não saem do lugar enquanto estão à vista (DEM-122). */
import { expect, test, type Page } from '@playwright/test';
import { chooseMinistry } from './choose-ministry';
import { useDemoClock } from './demo-clock';

declare global {
  interface Window {
    /** As mudanças de altura do atalho entre dois quadros em que ele estava à vista. */
    shortcutMoves: string[];
  }
}

const watchShortcut = (page: Page) =>
  page.evaluate(() => {
    window.shortcutMoves = [];
    let last: number | null = null;
    const watch = () => {
      const link = document.querySelector('main nav a[href="/vocal"]');
      const top = link?.checkVisibility({ visibilityProperty: true })
        ? Math.round(link.getBoundingClientRect().top + window.scrollY)
        : null;
      if (last !== null && top !== null && top !== last)
        window.shortcutMoves.push(`${last}→${top}`);
      last = top;
      requestAnimationFrame(watch);
    };
    watch();
  });

for (const width of [320, 768, 1440]) {
  test(`the shortcuts stay where they appear, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await useDemoClock(page);
    await page.goto('/sign-in');
    await watchShortcut(page);
    const vocal = page.getByRole('main').getByRole('link', { name: 'Treino vocal' });
    const settled = async () => {
      await expect(vocal).toBeVisible();
      // A folga deixa chegar o que ainda carregasse, como o botão do modo músico.
      await page.waitForTimeout(1_000);
      expect(await page.evaluate(() => window.shortcutMoves)).toEqual([]);
    };

    await page.getByRole('button', { name: /Carla Souza/ }).click();
    await expect(page.getByRole('heading', { name: 'Nenhum evento agendado' })).toBeVisible();
    await settled();

    // Na coluna ao lado (1280 px ou mais), a altura não depende da agenda.
    if (width < 1280) {
      await chooseMinistry(page);
      await expect(page.getByRole('region', { name: 'Próximo evento' })).toBeVisible();
      await settled();
    }

    await vocal.click();
    await expect(page).toHaveURL(/\/vocal$/);
  });
}
