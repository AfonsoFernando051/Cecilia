/** BR61 e BR62: duplicar um evento e convidar alguém a tocar nele. */
import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from './axe';
import { chooseMinistry } from './choose-ministry';
import { useDemoClock } from './demo-clock';

async function check(page: Page, width: number, name: string) {
  expect(await axeViolations(page), name).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    width,
  );
  await page.screenshot({ path: test.info().outputPath(`${name}-${width}.png`) });
}

for (const width of [360, 1440]) {
  test(`shares and duplicates an event at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await useDemoClock(page);
    await page.goto('/');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    await chooseMinistry(page);

    const share = page.getByRole('button', { name: /^Compartilhar evento/ }).first();
    await expect(share).toBeVisible();
    await check(page, width, '00-home');
    await share.click();
    const dialog = page.getByRole('dialog', { name: 'Compartilhar evento' });
    await expect(dialog.getByLabel('Link do convite')).toHaveValue(/\/event-invite#code=/);
    await expect(dialog.getByRole('button', { name: 'Desativar os links' })).toBeVisible();
    await check(page, width, '01-share');
    await dialog.getByRole('button', { name: 'Fechar' }).click();
    await expect(share).toBeFocused();

    await page
      .getByRole('list', { name: 'Agenda a seguir' })
      .getByRole('link', { name: /Missa das 10h/ })
      .first()
      .click();
    await page.getByRole('button', { name: 'Mais ações do evento' }).click();
    await expect(page.getByRole('button', { name: 'Compartilhar evento' })).toBeVisible();
    // Aberto, o menu cobre o que está atrás: a acessibilidade é conferida com ele fechado.
    await page.screenshot({ path: test.info().outputPath(`02-menu-${width}.png`) });
    await page.getByRole('button', { name: 'Duplicar evento' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Duplicar evento' })).toBeVisible();
    await check(page, width, '03-duplicate');
    await page.getByLabel('Data', { exact: true }).fill('2027-01-10');
    await page.getByRole('button', { name: 'Criar evento' }).click();
    await expect(page.getByRole('list', { name: 'Músicas de Entrada' })).toBeVisible();
    await expect(page.getByText('Domingo, 10 de janeiro de 2027')).toBeVisible();
    await check(page, width, '04-copy');
  });
}
