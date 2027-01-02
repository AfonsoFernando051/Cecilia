import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';
import { chooseMinistry } from './choose-ministry';
import { useDemoClock } from './demo-clock';

// Carla modera o catálogo: envia o próprio template, decide sobre ele e o usa (BR78).
for (const width of [390, 1440]) {
  test(`shares a template with everyone through the moderation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const check = async (name: string) => {
      expect(await axeViolations(page), name).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true });
    };
    const openProfile = async () => {
      const back = page.getByRole('link', { name: /^Voltar para / }).first();
      if (await back.isVisible()) await back.click();
      await page.getByRole('link', { name: 'Perfil' }).first().click();
    };
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Carla Souza/ }).click();
    await chooseMinistry(page);
    await openProfile();
    await page.getByRole('link', { name: /^Templates de momentos/ }).click();
    await page.getByRole('link', { name: 'Novo template' }).click();
    await page.getByLabel('Nome do template').fill('Retiro de exemplo');
    for (const moment of ['Momento um', 'Momento dois']) {
      await page.getByLabel('Nome do novo momento').fill(moment);
      await page.getByRole('button', { name: 'Adicionar momento' }).click();
    }
    await page.getByRole('button', { name: 'Criar template' }).click();
    await page.getByRole('button', { name: /^Compartilhar com todos/ }).click();
    await page.getByRole('button', { name: 'Enviar para análise' }).click();
    await expect(page.getByText('Em análise')).toBeVisible();

    await openProfile();
    await page
      .getByRole('link', { name: /^Moderação/ })
      .first()
      .click();
    const waiting = page.getByRole('list', { name: 'Templates em análise' });
    await expect(waiting.getByText('Momento um · Momento dois')).toBeVisible();
    await check('moderation');
    await page.getByRole('button', { name: 'Recusar template: Retiro de exemplo' }).click();
    await check('reject');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Aprovar template: Retiro de exemplo' }).click();
    const shared = page.getByRole('list', { name: 'Templates de todos' });
    await expect(shared.getByText('Retiro de exemplo')).toBeVisible();
    await check('approved');
    await page.getByRole('button', { name: 'Retirar template: Retiro de exemplo' }).click();
    await page.getByLabel('Motivo').fill('Motivo fictício');
    await page.getByRole('dialog').getByRole('button', { name: 'Retirar template' }).click();
    await expect(page.getByText('Nenhum template disponível para todos.')).toBeVisible();

    await openProfile();
    await page.getByRole('link', { name: /^Templates de momentos/ }).click();
    await expect(page.getByText('Retirado pela moderação')).toBeVisible();
    await expect(page.getByText('Motivo: Motivo fictício')).toBeVisible();
    await check('taken-down');
  });
}
