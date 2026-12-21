/** O exercício guiado por som na demonstração: ouvir, cantar, pausar e as escolhas (BR50). */
import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';
import { useDemoClock } from './demo-clock';

const WIDTHS = [320, 1440];

for (const width of WIDTHS) {
  test(`the sound guides a vocal exercise, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Carla Souza/ }).click();
    await page.getByRole('link', { name: 'Treino vocal' }).first().click();
    await page.getByRole('link', { name: /Escalas/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Escalas' })).toBeVisible();
    await page.getByText('Rápido', { exact: true }).click();
    expect(await axeViolations(page)).toEqual([]);

    await page.getByRole('button', { name: 'Começar' }).click();

    await expect(page.getByText('Ouça', { exact: true })).toBeVisible();
    await expect(page.getByText('Sol 3', { exact: true })).toBeVisible();
    // Rápido, o acorde e o padrão para ouvir duram 5,25 s; depois, "Prepare-se" e "Cante".
    await expect(page.getByText('Cante', { exact: true })).toBeVisible({ timeout: 8_000 });
    expect(await axeViolations(page)).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);

    await page.getByRole('button', { name: 'Pausar' }).click();
    await expect(page.getByRole('radio', { name: 'Rápido' })).toBeChecked();
  });
}
