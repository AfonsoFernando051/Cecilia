/** As trilhas para evoluir a voz na demonstração: escolher o nível, treinar e dizer como foi (BR50). */
import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from './axe';
import { useDemoClock } from './demo-clock';

const WIDTHS = [320, 1440];

async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
}

for (const width of WIDTHS) {
  test(`a track develops the voice, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Carla Souza/ }).click();
    await page.getByRole('link', { name: 'Treino vocal' }).first().click();
    await expect(page.getByRole('list', { name: 'Evoluir a voz' })).toBeVisible();
    await expectNoOverflow(page);
    expect(await axeViolations(page)).toEqual([]);

    await page.getByRole('link', { name: /^Vibrato/ }).click();
    await page.getByText('Nível 2', { exact: true }).click();
    await expect(page.getByRole('link', { name: /Onda que acelera/ })).toBeVisible();
    await expectNoOverflow(page);
    expect(await axeViolations(page)).toEqual([]);

    await page.getByRole('button', { name: /Treinar por/ }).click();
    await expect(page.getByText('Vibrato · Nível 2 de 3')).toBeVisible();
    for (let step = 0; step < 3; step += 1) {
      await page.getByRole('button', { name: 'Pular' }).click();
    }
    expect(await axeViolations(page)).toEqual([]);
    await page.getByRole('button', { name: 'Incomodou' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Descanse a voz hoje' })).toBeVisible();

    await page.getByRole('link', { name: 'Voltar às trilhas' }).click();
    await expect(page.getByRole('link', { name: /^Vibrato.*Nível 1 de 3/ })).toBeVisible();
  });
}
