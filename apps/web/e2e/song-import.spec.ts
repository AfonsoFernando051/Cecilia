/** Importação de músicas em lote: do texto colado e do vídeo até a Biblioteca (RF70, BR89). */
import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';
import { useDemoClock } from './demo-clock';
import { openSection } from './open-section';

const SHEET = [
  'Canto Importado',
  'Autor Exemplo',
  '',
  'Tom: D',
  '',
  'D              A/C#',
  'Luz que brilha no caminho',
].join('\n');

for (const { width, theme } of [
  { width: 390, theme: 'dark' },
  { width: 1440, theme: 'light' },
] as const) {
  test(`imports songs in a batch at ${width}px in ${theme} mode`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Carla Souza/ }).click();
    if (width < 1024) {
      await page
        .getByRole('navigation', { name: 'Seções' })
        .getByRole('link', { name: 'Perfil' })
        .click();
    }
    await page.getByRole('link', { name: 'Importar músicas' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Importar músicas' })).toBeVisible();

    await page.getByLabel('Colar cifra').fill(SHEET);
    await page.getByRole('button', { name: 'Adicionar cifra colada' }).click();
    await page.getByLabel('Links de vídeos do YouTube').fill('https://youtu.be/abcDEF12_-3');
    await page.getByRole('button', { name: 'Ler vídeos' }).click();
    const pasted = page.getByRole('article', { name: 'Canto Importado' });
    const video = page.getByRole('article', { name: 'Canção do Vídeo Fictício' });
    await expect(pasted).toBeVisible();
    await expect(video.getByText(/foi deduzido dos acordes/)).toBeVisible();
    await video.getByText('Conferir e editar os campos').click();
    await expect(video.getByLabel('Título', { exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('lote.png'), fullPage: true });
    expect(await axeViolations(page)).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);

    await page.getByLabel(/Declaro que tenho autorização/).check();
    await page.getByRole('button', { name: 'Publicar 2 músicas' }).click();
    await expect(page.getByText(/Publicadas: 2/)).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('resultado.png'), fullPage: true });
    expect(await axeViolations(page)).toEqual([]);

    if (width < 1024) return;
    await openSection(page, 'Biblioteca');
    await page.getByRole('searchbox').first().fill('Canto Importado');
    await expect(page.getByRole('link', { name: /Canto Importado/ }).first()).toBeVisible();
  });
}
