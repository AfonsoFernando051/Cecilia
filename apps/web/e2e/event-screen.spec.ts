/** A tela do evento: cabeçalho, aviso de finalizar, repertório por momento e menus. */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { axeViolations } from './axe';
import { useDemoClock } from './demo-clock';
import { openSection } from './open-section';
import { chooseMinistry } from './choose-ministry';

async function openSundayMass(page: Page, width: number, user: RegExp) {
  await useDemoClock(page);
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/sign-in');
  await page.getByRole('button', { name: user }).click();
  await chooseMinistry(page);
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
  // Meia hora depois do início da missa das 10h: ela está em andamento.
  await page.clock.setFixedTime(new Date('2026-12-06T10:30:00-03:00'));
  await openSection(page, 'Eventos');
  await page
    .getByRole('main')
    .getByRole('link', { name: /Missa das 10h/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Missa das 10h' })).toBeVisible();
}

/**
 * Com um menu aberto, o axe conta como "parcialmente cobertos" os controles sob o painel, que
 * nem dá para tocar enquanto ele está aberto; o tamanho dos itens do menu é conferido à parte.
 */
async function expectSound(page: Page, width: number, menuOpen = false) {
  expect(await axeViolations(page, undefined, menuOpen ? ['target-size'] : [])).toEqual([]);
  if (menuOpen) {
    for (const box of await page
      .locator('[data-menu-item]')
      .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height)))
      expect(box).toBeGreaterThanOrEqual(width < 1024 ? 44 : 36);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    width,
  );
}

/** O menu aberto cabe na largura da tela, esteja o botão onde estiver. */
async function expectMenuOnScreen(page: Page, width: number) {
  const edges = () =>
    page
      .locator('[data-menu-item]')
      .first()
      .evaluate((item) => item.getBoundingClientRect())
      .then(({ left, right }) => left >= 0 && right <= width);
  await expect.poll(edges).toBe(true);
}

/** O título não divide a linha com os botões quando ela é estreita: um cobriria o outro. */
async function expectTitleClearOf(page: Page, action: Locator) {
  const title = await page.getByRole('main').getByRole('heading', { level: 1 }).boundingBox();
  const button = await action.boundingBox();
  if (!title || !button) throw new Error('O título e o botão deveriam estar à vista.');
  expect(button.y >= title.y + title.height || button.x >= title.x + title.width).toBe(true);
}

for (const { width, scheme } of [
  { width: 390, scheme: 'light' },
  { width: 1440, scheme: 'dark' },
] as const) {
  test(`coordinates a mass in progress at ${width}px in ${scheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openSundayMass(page, width, /Ana Ribeiro/);
    const main = page.getByRole('main');

    await expect(main.getByText('Em andamento').first()).toBeVisible();
    const banner = main.getByRole('region', { name: 'Em andamento' });
    await expect(banner.getByText(/Acontecendo desde 10:00/)).toBeVisible();
    await expect(banner.getByRole('button', { name: 'Finalizar evento' })).toBeVisible();
    await expect(main.getByRole('heading', { level: 3, name: 'Entrada' })).toBeVisible();
    await expect(main.getByRole('button', { name: 'Publicar repertório' })).toBeVisible();
    await expectSound(page, width);
    await page.screenshot({
      path: test.info().outputPath(`event-${width}-${scheme}.png`),
      fullPage: true,
    });

    await main.getByRole('button', { name: 'Mais ações do evento' }).click();
    await expect(main.getByRole('button', { name: 'Cancelar evento' })).toBeVisible();
    await expectSound(page, width, true);
    await page.keyboard.press('Escape');
    await expect(main.getByRole('button', { name: 'Cancelar evento' })).toHaveCount(0);

    // A janela aberta pelo menu devolve o foco ao botão dele, e não ao começo da página.
    const actions = main.getByRole('button', { name: 'Mais ações do evento' });
    await actions.click();
    await main.getByRole('button', { name: 'Cancelar evento' }).click();
    const dialog = page.getByRole('dialog', { name: 'Cancelar evento' });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(actions).toBeFocused();

    await main.getByRole('button', { name: 'Mais ações de Luz da Manhã' }).click();
    await expectMenuOnScreen(page, width);
    await expect(main.getByRole('button', { name: 'Remover Luz da Manhã' })).toBeVisible();
    await expectSound(page, width, true);
    await page.screenshot({ path: test.info().outputPath(`event-menu-${width}-${scheme}.png`) });
  });

  test(`shows a musician the published repertoire at ${width}px in ${scheme} mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openSundayMass(page, width, /Bruno/);
    const main = page.getByRole('main');

    await expect(main.getByRole('link', { name: 'Abrir modo músico' })).toBeVisible();
    await expectTitleClearOf(page, main.getByRole('link', { name: 'Abrir modo músico' }));
    await expect(main.getByRole('region', { name: 'Em andamento' })).toHaveCount(0);
    await expect(main.getByRole('button', { name: 'Mais ações do evento' })).toHaveCount(0);
    await expect(main.getByRole('list', { name: 'Músicas de Entrada' })).toBeVisible();
    await expectSound(page, width);
    await page.screenshot({
      path: test.info().outputPath(`event-musician-${width}-${scheme}.png`),
      fullPage: true,
    });
  });
}
