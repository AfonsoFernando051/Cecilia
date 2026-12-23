/** Os botões do exercício ficam à vista sem rolar, antes de começar e cantando (BR50). */
import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';

for (const { width, height } of [
  { width: 360, height: 640 },
  { width: 1440, height: 764 },
]) {
  test(`the exercise can be started and paused without scrolling, at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Carla Souza/ }).click();
    await page.getByRole('link', { name: 'Treino vocal' }).first().click();
    await page.getByRole('link', { name: /Escalas/ }).click();

    const start = page.getByRole('button', { name: 'Começar' });
    await expect(start).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: test.info().outputPath('before.png') });
    expect(await axeViolations(page)).toEqual([]);
    await start.click();

    await expect(page.getByRole('button', { name: 'Pausar' })).toBeInViewport({ ratio: 1 });
    // A nota a cantar também: a tela se compacta enquanto o tempo corre.
    const note = page.getByText('Sol 3', { exact: true });
    await expect(note).toBeInViewport({ ratio: 1 });
    const [noteBox, pauseBox] = await Promise.all([
      note.boundingBox(),
      page.getByRole('button', { name: 'Pausar' }).boundingBox(),
    ]);
    expect((noteBox?.y ?? 0) + (noteBox?.height ?? 0)).toBeLessThanOrEqual(pauseBox?.y ?? 0);
    await page.screenshot({ path: test.info().outputPath('running.png') });
  });
}
