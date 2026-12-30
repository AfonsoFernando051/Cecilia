import { expect, test, type Page } from '@playwright/test';
import { useDemoClock } from './demo-clock';
import { axeViolations } from './axe';
import { chooseMinistry } from './choose-ministry';

async function choose(page: Page, moment: string, song: string) {
  const dialog = page.getByRole('dialog', { name: `Adicionar música: ${moment}` });
  await dialog.getByLabel('Buscar no catálogo').fill(song);
  await dialog.getByRole('button', { name: `Escolher ${song}` }).click();
  await expect(dialog).toBeHidden();
}

for (const width of [390, 1440]) {
  test(`prepares and plays a retreat at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const check = async (name: string) => {
      const violations = await axeViolations(page);
      expect(violations, name).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await page.screenshot({
        path: test.info().outputPath(`${name}-${width}.png`),
        fullPage: true,
      });
    };

    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    await chooseMinistry(page);
    await page.getByRole('link', { name: 'Novo evento' }).click();
    await page.getByLabel('Tipo de evento').selectOption('retreat');
    await page.getByLabel('Título').fill('Retiro de exemplo');
    await page.getByLabel('Data de início').fill('2026-12-11');
    await page.getByLabel('Data de término').fill('2026-12-13');
    await page.getByLabel('Horário de término').fill('16:00');
    await page.getByLabel('Local').fill('Casa de retiros (fictícia)');
    await check('form');
    await page.getByRole('button', { name: 'Criar evento' }).click();

    await expect(
      page.getByRole('main').getByText('Sexta-feira, 11 de dezembro a domingo, 13 de dezembro'),
    ).toBeVisible();
    await expect(page.getByRole('main').getByText('10:00, término às 16:00')).toBeVisible();
    await page.getByLabel('Nome do novo momento').fill('Adoração');
    await page.getByRole('button', { name: 'Escolher a primeira música' }).click();
    await choose(page, 'Adoração', 'Presença');
    await page.getByRole('button', { name: 'Adicionar música em Adoração' }).click();
    await choose(page, 'Adoração', 'Pão e Vinho');
    // Um momento ainda sem música fica no rascunho e fora da publicação (BR75).
    await page.getByLabel('Nome do novo momento').fill('Partilha');
    await page.getByRole('button', { name: 'Adicionar momento' }).click();
    await expect(page.getByText('Ainda sem música.')).toBeVisible();
    await page.getByLabel('Nome do novo momento').fill('Envio');
    await page.getByRole('button', { name: 'Escolher a primeira música' }).click();
    await choose(page, 'Envio', 'Envio');
    await expect(
      page.getByRole('list', { name: 'Músicas de Adoração' }).getByRole('listitem'),
    ).toHaveCount(2);
    await check('moments');

    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.getByText('Rascunho salvo.')).toBeVisible();
    await page.getByRole('button', { name: 'Publicar repertório' }).click();
    await expect(page.getByText('Sem música, não será publicado: Partilha.')).toBeVisible();
    await check('publish');
    await page.getByRole('button', { name: 'Publicar (simulado)' }).click();
    await page.getByRole('link', { name: 'Abrir modo músico' }).click();

    const stage = page.getByTestId('stage');
    await expect(stage.getByText('1 de 3')).toBeVisible();
    await expect(stage.getByText('Adoração')).toBeVisible();
    await check('stage');
    await page.getByRole('button', { name: 'Próxima' }).click();
    await expect(stage.getByText('Adoração')).toBeVisible();
    await page.getByRole('button', { name: 'Próxima' }).click();
    await expect(stage.getByRole('heading', { level: 1, name: 'Envio' })).toBeVisible();

    // Só um momento (BR82): a última música dele diz o que vem, e o cabeçalho troca o que se toca.
    await page.getByRole('link', { name: 'Sair do modo músico' }).click();
    await check('published');
    await page.getByRole('link', { name: 'Tocar momento: Adoração' }).click();
    await expect(stage.getByText('1 de 2')).toBeVisible();
    await page.getByRole('button', { name: 'Próxima' }).click();
    await expect(stage.getByText('A seguir: Envio')).toBeVisible();
    await check('moment-end');
    await page.getByRole('button', { name: /Escolher o que tocar$/ }).click();
    await check('moment-picker');
    await page.getByRole('button', { name: /^Todo o repertório/ }).click();
    await expect(stage.getByText('2 de 3')).toBeVisible();
  });
}
