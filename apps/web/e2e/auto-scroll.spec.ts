/** BR38, RF39: rolagem automática do modo músico, ligada só pela pessoa. */
import { expect, test, type Page } from '@playwright/test';
import { useDemoClock } from './demo-clock';
import { axeViolations } from './axe';

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

/**
 * Onde a página para depois de um gesto da pessoa. No Firefox e no Safari a roda do mouse
 * rola suave, e a página ainda anda depois que a rolagem automática já desligou.
 */
async function settledScrollY(page: Page): Promise<number> {
  let last = await scrollY(page);
  await expect
    .poll(async () => {
      await page.waitForTimeout(250);
      const now = await scrollY(page);
      const moved = now !== last;
      last = now;
      return moved;
    })
    .toBe(false);
  return last;
}

for (const width of [360, 1440]) {
  test(`scrolls the chord sheet on its own after the person turns it on at ${width}px`, async ({
    page,
  }) => {
    // Tela baixa: a cifra precisa passar da altura da janela para haver o que rolar.
    await page.setViewportSize({ width, height: 560 });
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Bruno/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
    const section = page.getByRole('navigation', { name: width >= 1024 ? 'Principal' : 'Seções' });
    await section.getByRole('link', { name: 'Eventos' }).click();
    await page
      .getByRole('main')
      .getByRole('link', { name: /Missa das 10h/ })
      .first()
      .click();
    await page.getByRole('main').getByRole('link', { name: 'Abrir modo músico' }).click();

    const stage = page.getByTestId('stage');
    await expect(stage.getByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeVisible();
    const toggle = stage.getByRole('button', { name: 'Rolagem automática' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(stage.getByText('Velocidade 3 de 5')).toBeVisible();

    // Desligada, nada se move.
    await page.waitForTimeout(600);
    expect(await scrollY(page)).toBe(0);

    await stage.getByRole('button', { name: 'Rolagem mais rápida' }).click();
    await expect(stage.getByText('Velocidade 4 de 5')).toBeVisible();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => scrollY(page)).toBeGreaterThan(20);
    expect(await axeViolations(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.screenshot({ path: test.info().outputPath(`auto-scroll-${width}.png`) });

    // Rolar por conta própria devolve a leitura à pessoa.
    await page.mouse.move(width / 2, 200);
    await page.mouse.wheel(0, 120);
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    const leftAt = await settledScrollY(page);
    await page.waitForTimeout(600);
    expect(await scrollY(page)).toBe(leftAt);

    // Outra música começa parada.
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await stage.getByRole('button', { name: 'Próxima' }).click();
    await expect(
      stage.getByRole('heading', { level: 1, name: 'Perdão, Senhor (exemplo)' }),
    ).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    const nextAt = await settledScrollY(page);
    await page.waitForTimeout(600);
    expect(await scrollY(page)).toBe(nextAt);
  });
}
