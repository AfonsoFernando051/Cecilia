/** Minha extensão na demonstração: informar as notas e ver os exercícios caberem nelas (BR50). */
import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';

for (const width of [320, 1440]) {
  test(`the exercises fit the span of the person, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Carla Souza/ }).click();
    await page.getByRole('link', { name: 'Treino vocal' }).first().click();
    await page.getByRole('link', { name: /Minha extensão/ }).click();
    await page.getByLabel('Nota mais grave').selectOption({ label: 'Lá 2' });
    await page.getByLabel('Nota mais aguda').selectOption({ label: 'Mi 4' });
    expect(await axeViolations(page)).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    await page.getByRole('button', { name: 'Usar esta extensão' }).click();
    await expect(page.getByText('Os exercícios agora cabem na sua voz.')).toBeVisible();
    await expect(page.getByText(/fica entre a de baixo e a de barítono/)).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);

    await page.getByRole('link', { name: 'Treino vocal' }).first().click();
    await page.getByRole('link', { name: /Escalas/ }).click();
    await expect(page.getByText('Lá 2 a Mi 4')).toBeVisible();
    await page.getByRole('button', { name: 'Começar' }).click();
    // Um tom e meio acima da nota mais grave.
    await expect(page.getByText('Dó 3', { exact: true }).first()).toBeVisible();
  });
}
