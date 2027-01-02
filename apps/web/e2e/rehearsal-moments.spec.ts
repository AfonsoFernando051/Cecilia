import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';
import { chooseMinistry } from './choose-ministry';
import { useDemoClock } from './demo-clock';

for (const width of [390, 1440]) {
  test(`divides a rehearsal like a mass, from a template, at ${width}px`, async ({ page }) => {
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
    await page.getByRole('link', { name: 'Perfil' }).first().click();
    await page.getByRole('link', { name: /^Templates de momentos/ }).click();
    await page.getByRole('link', { name: 'Novo template' }).click();
    await page.getByLabel('Tipo de evento').selectOption('mass');
    await page.getByLabel('Nome do template').fill('Missa de exemplo');
    for (const moment of ['Final', 'Entrada']) {
      await page.getByRole('checkbox', { name: moment, exact: true }).check();
    }
    await check('template');
    await page.getByRole('button', { name: 'Criar template' }).click();
    await expect(page.getByText('Entrada · Final')).toBeVisible();

    // Ana envia o template a todos (BR78); a moderação é conferida em `template-sharing`.
    await page.getByRole('button', { name: 'Compartilhar com todos: Missa de exemplo' }).click();
    await expect(page.getByText(/nomes de pessoas, como os dos noivos/)).toBeVisible();
    await check('share');
    await page.getByRole('button', { name: 'Enviar para análise' }).click();
    await expect(page.getByText('Em análise')).toBeVisible();
    await check('in-review');

    const back = page.getByRole('link', { name: /^Voltar para / }).first();
    if (await back.isVisible()) await back.click();
    await page.getByRole('link', { name: 'Início', exact: true }).first().click();
    await page.getByRole('link', { name: 'Novo evento' }).click();
    await page.getByLabel('Tipo de evento').selectOption('rehearsal');
    await page.getByLabel('Título').fill('Ensaio de exemplo');
    await page.getByLabel('Data', { exact: true }).fill('2026-12-10');
    await page.getByLabel('Local').fill('Salão (fictício)');
    await page.getByRole('button', { name: 'Criar evento' }).click();
    await page.getByRole('button', { name: 'Começar com um template' }).click();
    await check('choose');
    await page.getByRole('button', { name: 'Usar template Missa de exemplo' }).click();
    await page.getByRole('button', { name: 'Adicionar música em Entrada' }).click();
    const picker = page.getByRole('dialog');
    await picker.getByLabel('Buscar no catálogo').fill('Presença');
    await picker.getByRole('button', { name: 'Escolher Presença' }).first().click();
    await expect(picker).toBeHidden();
    await check('divided');

    await page.getByRole('button', { name: 'Remover o momento Entrada' }).click();
    await check('remove');
    await page.getByRole('button', { name: 'Manter em "Sem momento"' }).click();
    await expect(page.getByRole('heading', { level: 3, name: 'Sem momento' })).toBeVisible();
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.getByText('Rascunho salvo.')).toBeVisible();

    // O ensaio dá origem a uma missa e, depois, vira ele mesmo a missa (BR77).
    await page.getByRole('button', { name: 'Mais ações do evento' }).click();
    await page.getByRole('button', { name: 'Transformar em missa' }).click();
    await expect(page.getByText(/Não dá para desfazer/)).toBeVisible();
    await check('conversion');
    await page.getByRole('link', { name: 'Criar missa a partir deste ensaio' }).click();
    await expect(page.getByText('A partir do ensaio: Ensaio de exemplo')).toBeVisible();
    await page.getByLabel('Data', { exact: true }).fill('2026-12-13');
    await check('create');
    await page.getByRole('button', { name: 'Criar evento' }).click();
    await expect(page.getByText(/Repertório copiado/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Presença' })).toBeVisible();
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.getByText('Rascunho salvo.')).toBeVisible();
    await page.goBack();
    await page.goBack();
    await page.getByLabel('Título').fill('Missa de exemplo');
    await page.getByRole('button', { name: 'Transformar em missa' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Missa de exemplo' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Presença' })).toBeVisible();
    await check('converted');
  });
}
