/** BR19: link de referência por item e Modo ensaio no modo músico. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { useDemoClock } from './demo-clock';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const VIDEO = 'https://youtu.be/abcDEF12_-3';

for (const width of [390, 1440]) {
  test(`rehearses with a reference link at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 900 });
    // O teste não sai para a internet: o serviço é respondido aqui.
    await context.route('https://youtu.be/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>video</title>' }),
    );
    const check = async (name: string) => {
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(violations, name).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await page.screenshot({ path: test.info().outputPath(`${name}-${width}.png`) });
    };

    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    await page
      .getByRole('main')
      .getByRole('link', { name: /6 de dezembro/ })
      .click();

    await page
      .getByRole('button', { name: 'Adicionar link de referência de Luz da Manhã' })
      .click();
    await page.getByLabel('Link de referência de Luz da Manhã').fill(VIDEO);
    await check('editor-field');
    await page.getByRole('button', { name: 'Usar link' }).click();
    await expect(page.getByText('Referência: YouTube')).toBeVisible();
    await check('editor-linked');
    await page.getByRole('button', { name: 'Publicar repertório' }).click();
    await page.getByRole('button', { name: 'Publicar (simulado)' }).click();
    await expect(page.getByText('Repertório publicado (simulado).')).toBeVisible();
    await page.getByRole('link', { name: 'Abrir modo músico' }).click();

    const stage = page.getByTestId('stage');
    const open = stage.getByRole('button', { name: 'Abrir no YouTube' });
    await expect(stage.getByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeVisible();
    await expect(open).toBeHidden();
    await stage.getByRole('checkbox', { name: 'Modo ensaio' }).check();
    await expect(open).toBeVisible();
    await check('stage');

    const popup = page.waitForEvent('popup');
    await open.click();
    const tab = await popup;
    await tab.waitForURL(VIDEO);
    expect(await tab.evaluate(() => window.opener)).toBeNull();
    await tab.close();

    await context.setOffline(true);
    await expect(open).toBeDisabled();
    await expect(stage.getByText('A mídia precisa de internet.')).toBeVisible();
    await check('stage-offline');
    await stage.getByRole('button', { name: 'Próxima' }).click();
    await expect(stage.getByText('2 de 8')).toBeVisible();
  });
}
