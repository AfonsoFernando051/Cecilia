import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from './axe';
import { chooseMinistry } from './choose-ministry';
import { useDemoClock } from './demo-clock';

/** No celular, a tela de detalhe troca a barra inferior pelo caminho de volta. */
async function goHome(page: Page) {
  const home = page.getByRole('link', { name: 'Início', exact: true }).first();
  const back = page.getByRole('link', { name: /^Voltar para / }).first();
  await expect(home.or(back).first()).toBeVisible();
  if (!(await home.isVisible())) await back.click();
  await home.click();
}

async function createWedding(page: Page, title: string) {
  await goHome(page);
  await page.getByRole('link', { name: 'Novo evento' }).click();
  await page.getByLabel('Tipo de evento').selectOption('wedding');
  await page.getByLabel('Título').fill(title);
  await page.getByLabel('Data', { exact: true }).fill('2026-12-12');
  await page.getByLabel('Local').fill('Igreja (fictícia)');
  await page.getByRole('button', { name: 'Criar evento' }).click();
  await expect(page.getByLabel('Nome do novo momento')).toBeVisible();
}

for (const width of [390, 1440]) {
  test(`reuses the moments of a wedding through a template at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const check = async (name: string) => {
      expect(await axeViolations(page), name).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true });
    };
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    await chooseMinistry(page);

    await createWedding(page, 'Primeiro casamento de exemplo');
    for (const moment of ['Momento um', 'Momento dois']) {
      await page.getByLabel('Nome do novo momento').fill(moment);
      await page.getByRole('button', { name: 'Adicionar momento' }).click();
    }
    await page.getByRole('button', { name: 'Salvar momentos como template' }).click();
    await page.getByLabel('Nome do template').fill('Casamento de exemplo');
    await check('save');
    await page.getByRole('button', { name: 'Criar template' }).click();
    await expect(page.getByText(/^Template salvo\./)).toBeVisible();
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.getByText('Rascunho salvo.')).toBeVisible();

    await goHome(page);
    await page.getByRole('link', { name: 'Perfil' }).first().click();
    await page.getByRole('link', { name: /^Templates de momentos/ }).click();
    await expect(page.getByText('Momento um · Momento dois')).toBeVisible();
    await check('list');
    await page.getByRole('link', { name: 'Editar Casamento de exemplo' }).click();
    await page.getByLabel('Nome do novo momento').fill('Momento três');
    await page.getByRole('button', { name: 'Adicionar momento' }).click();
    await check('form');
    await page.getByRole('button', { name: 'Salvar template' }).click();
    await expect(page.getByText('Momento um · Momento dois · Momento três')).toBeVisible();

    await createWedding(page, 'Segundo casamento de exemplo');
    await page.getByRole('button', { name: 'Começar com um template' }).click();
    await check('choose');
    await page.getByRole('button', { name: 'Usar template Casamento de exemplo' }).click();
    await expect(page.getByRole('heading', { level: 3, name: 'Momento três' })).toBeVisible();
    await check('applied');
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.getByText('Rascunho salvo.')).toBeVisible();
  });
}

test('renaming a moment keeps what was typed in a new template', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await useDemoClock(page);
  await page.goto('/sign-in');
  await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
  await chooseMinistry(page);
  await goHome(page);
  await page.getByRole('link', { name: 'Perfil' }).first().click();
  await page.getByRole('link', { name: /^Templates de momentos/ }).click();
  await page.getByRole('link', { name: 'Novo template' }).click();
  await page.getByLabel('Tipo de evento').selectOption('wedding');
  await page.getByLabel('Nome do template').fill('Casamento renomeado');
  for (const moment of ['Um', 'Dois']) {
    await page.getByLabel('Nome do novo momento').fill(moment);
    await page.getByRole('button', { name: 'Adicionar momento' }).click();
  }

  await page.getByRole('button', { name: 'Renomear o momento Um' }).click();
  await page.getByLabel('Novo nome de Um').fill('Primeiro');
  await page.getByRole('button', { name: 'Salvar nome' }).click();
  await page.getByRole('button', { name: 'Renomear o momento Dois' }).click();
  await page.getByLabel('Novo nome de Dois').fill('Segundo');
  await page.getByLabel('Novo nome de Dois').press('Enter');
  await page.getByRole('button', { name: 'Criar template' }).click();

  await expect(page.getByText('Primeiro · Segundo')).toBeVisible();
});
