/** BR68, RF57: ler a cifra no Modo Baixo e reencontrá-lo na visita seguinte. */
import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from './axe';
import { useDemoClock } from './demo-clock';
import { openSong } from './open-song';
import { openKeyPanel } from './open-key-panel';

async function openInMusicianMode(page: Page, width: number) {
  await useDemoClock(page);
  await page.goto('/sign-in');
  await page.getByRole('button', { name: /Carla Souza/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
  const section = page.getByRole('navigation', { name: width >= 1024 ? 'Principal' : 'Seções' });
  await section.getByRole('link', { name: 'Biblioteca' }).click();
  await openSong(page, 'Luz da Manhã');
  await page.getByRole('link', { name: 'Abrir no modo músico' }).click();
  const stage = page.getByTestId('stage');
  await expect(stage.getByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeVisible();
  return stage;
}

for (const width of [360, 1440]) {
  test(`reads a song in the Bass mode at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const stage = await openInMusicianMode(page, width);

    await stage.getByRole('button', { name: 'Ajustes de leitura' }).click();
    await stage.getByText('Baixo 4 cordas').click();
    await page.screenshot({ path: test.info().outputPath(`settings-${width}.png`) });
    expect(await axeViolations(page)).toEqual([]);
    await page.keyboard.press('Escape');

    const notes = stage.getByRole('region', { name: 'Notas do baixo' });
    await expect(notes.getByRole('img', { name: /^D\/F# no baixo: toque a terça/ })).toBeVisible();
    await expect(stage.getByText('Baixo 4 cordas')).toBeVisible();
    const keyPanel = await openKeyPanel(page);
    await expect(keyPanel.getByText('Modo Baixo: a cifra está no tom que soa, G.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(stage.locator('.chord-sheet .bass-note').first()).toHaveText('G');
    expect(await axeViolations(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.screenshot({ path: test.info().outputPath(`bass-${width}.png`) });

    await stage.getByRole('button', { name: 'Ajustes de leitura' }).click();
    await stage.getByRole('button', { name: 'Usar tema claro' }).click();
    expect(await axeViolations(page)).toEqual([]);

    const nextVisit = await openInMusicianMode(page, width);
    await expect(nextVisit.getByRole('region', { name: 'Notas do baixo' })).toBeVisible();
  });
}
