/** BR38, RF39: rolagem automática do modo músico, ligada só pela pessoa. */
import { expect, test, type Page } from '@playwright/test';
import { useDemoClock } from './demo-clock';
import { openSection } from './open-section';
import { axeViolations } from './axe';
import { chooseMinistry } from './choose-ministry';

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

for (const { width, height } of [
  { width: 360, height: 420 },
  { width: 1440, height: 560 },
]) {
  test(`scrolls the chord sheet on its own after the person turns it on at ${width}px`, async ({
    page,
  }) => {
    // Tela baixa: a cifra precisa passar da altura da janela para haver o que rolar.
    await page.setViewportSize({ width, height });
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Bruno/ }).click();
    await chooseMinistry(page);
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
    await openSection(page, 'Eventos');
    await page
      .getByRole('main')
      .getByRole('link', { name: /Missa das 10h/ })
      .first()
      .click();
    await page.getByRole('main').getByRole('link', { name: 'Abrir modo músico' }).click();

    const stage = page.getByTestId('stage');
    await expect(stage.getByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeVisible();
    const start = stage.getByRole('button', { name: 'Rolar automaticamente' });
    const pause = stage.getByRole('button', { name: 'Pausar rolagem' });
    await expect(start).toBeVisible();
    // Em telas estreitas a velocidade fica nos ajustes de leitura.
    const narrow = width < 768;
    if (narrow) await stage.getByRole('button', { name: 'Ajustes de leitura' }).click();
    await expect(stage.getByText('3 de 5').filter({ visible: true })).toBeVisible();

    // Desligada, nada se move.
    await page.waitForTimeout(600);
    expect(await scrollY(page)).toBe(0);

    await stage.getByRole('button', { name: 'Rolagem mais rápida' }).click();
    await expect(stage.getByText('4 de 5').filter({ visible: true })).toBeVisible();
    if (narrow) await page.keyboard.press('Escape');
    await start.click();
    await expect(pause).toBeVisible();
    await expect.poll(() => scrollY(page)).toBeGreaterThan(20);
    expect(await axeViolations(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.screenshot({ path: test.info().outputPath(`auto-scroll-${width}.png`) });

    // Rolar por conta própria devolve a leitura à pessoa.
    await page.mouse.move(width / 2, 200);
    await page.mouse.wheel(0, 120);
    await expect(start).toBeVisible();
    // O Firefox e o WebKit animam a rolagem da roda, que termina depois do evento; a página tem
    // de parar em seguida. O prazo é curto para a falha aparecer: se a rolagem automática
    // continuasse, só pararia no fim da música, bem depois dele.
    await expect(async () => {
      const leftAt = await scrollY(page);
      await page.waitForTimeout(600);
      expect(await scrollY(page)).toBe(leftAt);
    }).toPass({ timeout: 5_000 });

    // Outra música começa parada.
    // De volta ao alto, para ainda haver o que rolar.
    await page.evaluate(() => window.scrollTo(0, 0));
    await start.click();
    await expect(pause).toBeVisible();
    await stage.getByRole('button', { name: 'Próxima' }).click();
    await expect(
      stage.getByRole('heading', { level: 1, name: 'Perdão, Senhor (exemplo)' }),
    ).toBeVisible();
    await expect(start).toBeVisible();
    const nextAt = await scrollY(page);
    await page.waitForTimeout(600);
    expect(await scrollY(page)).toBe(nextAt);
  });
}

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 480 } });

  test('a tap on the sheet in focus mode keeps the scroll going', async ({ page }) => {
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Bruno/ }).click();
    await chooseMinistry(page);
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
    await openSection(page, 'Eventos');
    await page
      .getByRole('main')
      .getByRole('link', { name: /Missa das 10h/ })
      .first()
      .click();
    await page.getByRole('main').getByRole('link', { name: 'Abrir modo músico' }).click();
    const stage = page.getByTestId('stage');
    await expect(stage.getByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeVisible();

    await stage.getByRole('button', { name: 'Ajustes de leitura' }).click();
    // Tela baixa e letra maior: sem elas a música cabe na tela, e não há o que rolar.
    const larger = stage.getByRole('button', { name: 'Aumentar fonte' }).filter({ visible: true });
    await larger.click();
    await larger.click();
    await larger.click();
    await stage.getByRole('button', { name: 'Entrar no modo foco' }).click();
    await stage.getByRole('button', { name: 'Rolar automaticamente' }).click();
    await expect.poll(() => scrollY(page)).toBeGreaterThan(10);
    expect(await axeViolations(page)).toEqual([]);
    await page.screenshot({ path: test.info().outputPath('focus-scrolling-390.png') });

    // Tocar na cifra não é tomar a leitura: a rolagem segue.
    await page.touchscreen.tap(150, 320);
    const tappedAt = await scrollY(page);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(tappedAt + 5);
    await expect(stage.getByRole('button', { name: 'Pausar rolagem' })).toBeVisible();

    await stage.getByRole('button', { name: 'Pausar rolagem' }).click();
    await stage.getByRole('button', { name: 'Mostrar controles' }).click();
    await expect(stage.getByRole('button', { name: 'Ajustes de leitura' })).toBeVisible();
  });
});
