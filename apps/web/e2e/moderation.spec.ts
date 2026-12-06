import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { useDemoClock } from './demo-clock';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const SIDEBAR_WIDTH = 1024;

for (const { width, theme } of [
  { width: 390, theme: 'dark' },
  { width: 1440, theme: 'light' },
] as const) {
  test(`moderator resolves the queue at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    const wide = width >= SIDEBAR_WIDTH;

    const check = async (name: string, heading: string) => {
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(violations, name).toEqual([]);
      await page.screenshot({
        path: test.info().outputPath(`${name}-${theme}-${width}.png`),
        fullPage: true,
      });
    };

    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Carla Souza/ }).click();
    if (!wide) {
      await page
        .getByRole('navigation', { name: 'Seções' })
        .getByRole('link', { name: 'Perfil' })
        .click();
    }
    await page.getByRole('link', { name: 'Moderação' }).click();
    await check('moderation-queue', 'Moderação');

    await page.getByRole('link', { name: 'Canção em Moderação' }).click();
    await check('moderation-case', 'Canção em Moderação');
    await page.getByLabel('Quem autorizou').fill('Autor fictício, titular da obra');
    await page.getByLabel('Evidência da autorização').fill('Autorização fictícia por escrito');
    await page.getByLabel('Atribuição exigida').fill('Letra e música de Autor fictício.');
    await page.getByLabel('Território').fill('BR');
    await page.getByRole('checkbox', { name: 'Sem prazo definido' }).check();
    await page.getByRole('checkbox', { name: /exibição da letra e da cifra/ }).check();
    await page.getByRole('button', { name: 'Aprovar e publicar' }).click();
    await expect(page.getByText('Cifra aprovada e publicada.')).toBeVisible();
    await page.getByRole('link', { name: 'Voltar à fila' }).click();
    await expect(page.getByText('Nada aguardando análise.')).toBeVisible();

    await page.getByRole('link', { name: 'Oferta Simples' }).click();
    await check('moderation-report', 'Oferta Simples');
    await page.getByLabel('Justificativa').fill('Sem autorização (exemplo)');
    await page.getByRole('button', { name: 'Retirar do catálogo' }).click();
    await page.getByRole('button', { name: 'Confirmar retirada' }).click();
    await expect(page.getByText('Música retirada do catálogo.')).toBeVisible();
    await page.getByRole('link', { name: 'Voltar à fila' }).click();
    await expect(page.getByText('Nenhuma denúncia aberta.')).toBeVisible();
    await check('moderation-history', 'Moderação');
  });
}
