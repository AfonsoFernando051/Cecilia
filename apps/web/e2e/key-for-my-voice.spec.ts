/** O tom que cabe na voz de quem canta, no modo músico da demonstração (BR54). */
import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';
import { useDemoClock } from './demo-clock';

for (const width of [320, 1440]) {
  test(`suggests the key that fits the voice, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Carla Souza/ }).click();
    await page.getByRole('link', { name: 'Treino vocal' }).first().click();
    await page.getByRole('link', { name: /Minha extensão/ }).click();
    await page.getByLabel('Nota mais grave').selectOption({ label: 'Fá 3' });
    await page.getByLabel('Nota mais aguda').selectOption({ label: 'Si 4' });
    await page.getByRole('button', { name: 'Usar esta extensão' }).click();
    await expect(page.getByText('Os exercícios agora cabem na sua voz.')).toBeVisible();

    if (width < 1024) await page.getByRole('link', { name: 'Treino vocal' }).first().click();
    const section = page.getByRole('navigation', { name: width >= 1024 ? 'Principal' : 'Seções' });
    await section.getByRole('link', { name: 'Biblioteca' }).click();
    await page.getByLabel('Buscar por título ou artista').fill('Caminho de Vigília');
    // A busca vai para o endereço depois de uma pausa; um clique antes disso pode se perder (DEM-115).
    await expect(page).toHaveURL(/Caminho/);
    await page.getByRole('link', { name: /Caminho de Vigília/ }).click();
    await page.getByRole('link', { name: 'Abrir no modo músico' }).click();
    await page.getByRole('button', { name: 'Tom para a minha voz' }).click();

    const panel = page.getByRole('dialog', { name: 'Tom para a minha voz' });
    await expect(panel.getByText(/Passa 3 semitons do seu conforto/)).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
    await panel.getByRole('button', { name: /^Usar B\s*\./ }).click();

    await expect(page.getByText('Tom pessoal (original: D)')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}
