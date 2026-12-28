/** BR59: quem gerencia eventos monta a escala, e quem toca responde se vai. */
import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from './axe';
import { chooseMinistry } from './choose-ministry';
import { useDemoClock } from './demo-clock';

async function check(page: Page, width: number, name: string) {
  expect(await axeViolations(page), name).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    width,
  );
  await page.screenshot({ path: test.info().outputPath(`${name}-${width}.png`), fullPage: true });
}

async function enterAs(page: Page, person: RegExp) {
  await useDemoClock(page);
  await page.goto('/sign-in');
  await page.getByRole('button', { name: person }).click();
}

for (const { width, theme } of [
  { width: 360, theme: 'light' },
  { width: 1440, theme: 'dark' },
] as const) {
  test(`a musician answers from the home page at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await enterAs(page, /Bruno Lima/);

    // Aparece já no espaço pessoal, em que toda conta começa (BR20).
    const waiting = page.getByRole('region', { name: 'Responda à escala' });
    await expect(waiting).toBeVisible();
    await check(page, width, '00-home');
    await waiting.getByRole('link', { name: /Missa das 10h/ }).click();

    const roster = page.getByRole('region', { name: 'Escala' });
    await roster.getByRole('button', { name: 'Não posso' }).click();
    await roster.getByLabel('Motivo (opcional)').fill('Trabalho');
    await check(page, width, '01-reason');
    await roster.getByRole('button', { name: 'Avisar que não posso' }).click();
    await expect(roster.getByText('Motivo: Trabalho')).toBeVisible();
    await roster.getByRole('button', { name: 'Vou' }).click();
    await expect(roster.getByText('2 vão · 1 não vai')).toBeVisible();
  });

  test(`the coordination puts the roster together at ${width}px in ${theme} mode`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await enterAs(page, /Ana Ribeiro/);
    await chooseMinistry(page);
    await page
      .getByRole('link', { name: /Missa das 10h/ })
      .first()
      .click();

    const roster = page.getByRole('region', { name: 'Escala' });
    await expect(roster.getByRole('listitem')).toHaveCount(3);
    await check(page, width, '02-roster');
    await roster.getByRole('button', { name: 'Ações de Carla Souza na escala' }).click();
    await page.getByRole('button', { name: 'Tirar da escala' }).click();
    await expect(roster.getByRole('listitem')).toHaveCount(2);

    await roster.getByRole('button', { name: 'Escalar alguém' }).click();
    const dialog = page.getByRole('dialog', { name: 'Escalar alguém' });
    await dialog.getByLabel('Pessoa').selectOption({ label: 'Carla Souza' });
    await dialog.getByRole('checkbox', { name: 'Teclado' }).check();
    await dialog.getByLabel('Outras funções').fill('Sanfona');
    await check(page, width, '03-form');
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(roster.getByText('Teclado, Sanfona')).toBeVisible();
    await expect(roster.getByText('1 vai · 2 sem resposta')).toBeVisible();
  });
}
