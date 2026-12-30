/** O palco compacto: a cifra perto do topo, em pé e deitado, com os controles em painéis. */
import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from './axe';
import { useDemoClock } from './demo-clock';
import { openKeyPanel } from './open-key-panel';
import { openSong } from './open-song';

const sheetTop = (page: Page) =>
  page.evaluate(() => document.querySelector('.chord-sheet')?.getBoundingClientRect().top ?? -1);
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function openStage(page: Page) {
  await useDemoClock(page);
  await page.goto('/sign-in');
  await page.getByRole('button', { name: /Carla Souza/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Seções' })
    .getByRole('link', { name: 'Biblioteca' })
    .click();
  await openSong(page, 'Luz da Manhã');
  await page.getByRole('link', { name: 'Abrir no modo músico' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeVisible();
}

test('leaves the screen of a standing phone to the sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openStage(page);

  await page.getByRole('button', { name: 'Desenhos dos acordes' }).click();
  expect(await sheetTop(page)).toBeLessThan(200);
  await openKeyPanel(page);
  await page.screenshot({ path: test.info().outputPath('key-panel-390.png') });
  expect(await axeViolations(page)).toEqual([]);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Anotar para mim' }).click();
  await expect(page.getByLabel('Minha anotação')).toBeFocused();
  await page.screenshot({ path: test.info().outputPath('note-390.png') });
  expect(await axeViolations(page)).toEqual([]);
  expect(await overflow(page)).toBe(0);
});

for (const { width, height } of [
  { width: 844, height: 390 },
  { width: 667, height: 375 },
]) {
  test(`moves the controls to the side of a phone lying at ${width}px`, async ({ page }) => {
    // O menu da Biblioteca muda com a largura: a música abre em pé, e o aparelho gira depois.
    await page.setViewportSize({ width: 390, height: 844 });
    await openStage(page);
    await page.setViewportSize({ width, height });
    await page.getByRole('button', { name: 'Desenhos dos acordes' }).click();

    const key = await page.getByRole('button', { name: /^Tom G/ }).boundingBox();
    expect(key?.x).toBeGreaterThan(width - 88);
    expect(await sheetTop(page)).toBeLessThan(height / 2);
    await page.screenshot({ path: test.info().outputPath(`side-${width}.png`) });

    const panel = await openKeyPanel(page);
    await expect(panel).toBeInViewport({ ratio: 1 });
    // Clicável de verdade: o cabeçalho não pode ficar por cima do painel.
    await panel.getByRole('button', { name: 'Fechar' }).click();
    await expect(panel).toBeHidden();
    await openKeyPanel(page);
    await page.screenshot({ path: test.info().outputPath(`side-panel-${width}.png`) });
    expect(await axeViolations(page)).toEqual([]);
    expect(await overflow(page)).toBe(0);
  });
}
