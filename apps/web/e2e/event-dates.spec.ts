/** O mesmo evento em várias datas, com um repertório só (BR39). */
import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from './axe';
import { useDemoClock } from './demo-clock';
import { chooseMinistry } from './choose-ministry';

const TITLE = 'Missa do fim de semana';
const SATURDAY = 'Sábado, 19 de dezembro';
const SUNDAY = 'Domingo, 20 de dezembro';

async function chooseEntranceSong(page: Page, song: string) {
  await page.getByRole('button', { name: 'Adicionar música em Entrada' }).click();
  const dialog = page.getByRole('dialog', { name: 'Adicionar música: Entrada' });
  await dialog.getByLabel('Buscar no catálogo').fill(song);
  await dialog.getByRole('button', { name: `Escolher ${song}` }).click();
  await expect(dialog).toBeHidden();
}

for (const { width, scheme } of [
  { width: 390, scheme: 'light' },
  { width: 1440, scheme: 'dark' },
] as const) {
  test(`repeats a mass on several dates at ${width}px in ${scheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width, height: 900 });
    const main = page.getByRole('main');
    const dates = main.getByRole('navigation', { name: 'Datas deste evento' });
    const check = async (name: string) => {
      expect(await axeViolations(page), name).toEqual([]);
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

    // A missa de sábado à noite é a mesma de domingo de manhã.
    await main.getByLabel('Título').fill(TITLE);
    await main.getByLabel('Data', { exact: true }).fill('2026-12-19');
    await main.getByLabel('Horário', { exact: true }).fill('19:00');
    await main.getByLabel('Local').fill('Igreja matriz (fictícia)');
    await main.getByRole('button', { name: 'Adicionar outra data' }).click();
    const second = main.getByRole('group', { name: '2ª data' });
    await expect(second.getByLabel('Data', { exact: true })).toBeFocused();
    await second.getByLabel('Data', { exact: true }).fill('2026-12-20');
    await second.getByLabel('Horário').fill('10:00');
    await expect(main.getByText('Domingo de exemplo do Advento IV')).toBeVisible();
    await check('form');
    await main.getByRole('button', { name: 'Criar evento' }).click();

    // O repertório publicado num dia é o do outro.
    await expect(main.getByRole('heading', { level: 1, name: TITLE })).toBeVisible();
    await expect(dates.getByRole('link')).toHaveCount(2);
    await chooseEntranceSong(page, 'Presença');
    await dates.getByRole('link', { name: SUNDAY }).click();
    const unsaved = page.getByRole('dialog', { name: 'Trocar de data sem salvar?' });
    await expect(unsaved.getByRole('link', { name: 'Trocar sem salvar' })).toBeVisible();
    await check('unsaved');
    await unsaved.getByRole('button', { name: 'Voltar' }).click();
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.getByText('Rascunho salvo.')).toBeVisible();
    await page.getByRole('button', { name: 'Publicar repertório' }).click();
    await page.getByRole('button', { name: 'Publicar (simulado)' }).click();
    await expect(main.getByText('Publicado: revisão 1')).toBeVisible();
    await dates.getByRole('link', { name: SUNDAY }).click();
    await expect(main.getByText(SUNDAY).last()).toBeVisible();
    await expect(dates.getByRole('link', { name: SUNDAY })).toHaveAttribute('aria-current', 'page');
    await expect(main.getByText('Publicado: revisão 1')).toBeVisible();
    await expect(main.getByRole('link', { name: 'Presença' })).toBeVisible();

    // Mais uma data, depois de criado.
    await main.getByRole('button', { name: 'Mais ações do evento' }).click();
    await main.getByRole('button', { name: 'Adicionar outra data' }).click();
    const dialog = page.getByRole('dialog', { name: 'Adicionar outra data' });
    await dialog.getByLabel('Data').fill('2026-12-27');
    await check('add-date');
    await dialog.getByRole('button', { name: 'Adicionar data' }).click();
    await expect(dates.getByRole('link')).toHaveCount(3);
    await expect(main.getByText('Data adicionada.')).toBeVisible();
    await check('event');
    await dates.getByRole('link', { name: SATURDAY }).click();
    await expect(dates.getByRole('link', { name: SATURDAY })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(main.getByText('Data adicionada.')).toHaveCount(0);
    await dates.getByRole('link', { name: SUNDAY }).click();
    await expect(dates.getByRole('link', { name: SUNDAY })).toHaveAttribute('aria-current', 'page');

    // A saída do modo músico volta para a data de onde a pessoa veio.
    await main.getByRole('link', { name: 'Abrir modo músico' }).click();
    await expect(page.getByTestId('stage').getByText('1 de 1')).toBeVisible();
    await page.getByRole('link', { name: 'Sair do modo músico' }).click();
    await expect(dates.getByRole('link', { name: SUNDAY })).toHaveAttribute('aria-current', 'page');

    // Cancelar vale só para a data aberta.
    await main.getByRole('button', { name: 'Mais ações do evento' }).click();
    await main.getByRole('button', { name: 'Cancelar evento' }).click();
    await expect(page.getByText(/Só esta data será cancelada/)).toBeVisible();
    await page.getByRole('button', { name: 'Confirmar cancelamento' }).click();
    await expect(dates.getByRole('link', { name: SUNDAY })).toContainText('Cancelado');
    await expect(dates.getByRole('link', { name: SATURDAY })).not.toContainText('Cancelado');
    await check('cancelled');
  });
}
