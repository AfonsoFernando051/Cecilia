/** BR19: ouvir a música pelo link dela, na Biblioteca e no Modo ensaio. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { useDemoClock } from './demo-clock';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const VIDEO = 'https://youtu.be/abcDEF12_-3';

for (const width of [390, 1440]) {
  test(`listens to a song at ${width}px`, async ({ page, context }) => {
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
    const section = page.getByRole('navigation', { name: width >= 1024 ? 'Principal' : 'Seções' });

    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Carla Souza/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();

    // A moderação grava o link na música.
    await section.getByRole('link', { name: 'Biblioteca' }).click();
    await page.getByRole('link', { name: /Luz da Manhã/ }).click();
    await page.getByLabel('Link do YouTube').fill(VIDEO);
    await page.getByRole('button', { name: 'Salvar links' }).click();
    await expect(page.getByText('Links salvos.')).toBeVisible();
    // Os botões surgem acima do formulário, e o aviso continua à vista.
    await expect(page.getByText('Links salvos.')).toBeInViewport();
    const open = page.getByRole('button', { name: 'Abrir no YouTube' });
    await expect(open).toBeVisible();
    await check('song');

    const popup = page.waitForEvent('popup');
    await open.click();
    const tab = await popup;
    await tab.waitForURL(VIDEO);
    expect(await tab.evaluate(() => window.opener)).toBeNull();
    await tab.close();

    // No repertório que já usava a música, o link aparece no Modo ensaio.
    // Em tela estreita a música não tem a barra de seções: volta-se à Biblioteca antes.
    if (width < 1024) await page.getByRole('link', { name: 'Voltar para Biblioteca' }).click();
    await section.getByRole('link', { name: 'Início' }).click();
    await page
      .getByRole('main')
      .getByRole('link', { name: /6 de dezembro/ })
      .click();
    await page.getByRole('link', { name: 'Abrir modo músico' }).click();

    const stage = page.getByTestId('stage');
    const rehearse = stage.getByRole('button', { name: 'Abrir no YouTube' });
    await expect(stage.getByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeVisible();
    await expect(rehearse).toBeHidden();
    await stage.getByRole('checkbox', { name: 'Modo ensaio' }).check();
    await expect(rehearse).toBeVisible();
    await check('stage');

    await context.setOffline(true);
    await expect(rehearse).toBeDisabled();
    await expect(stage.getByText('A mídia precisa de internet.')).toBeVisible();
    await check('stage-offline');
    await stage.getByRole('button', { name: 'Próxima' }).click();
    await expect(stage.getByText('2 de 8')).toBeVisible();
  });
}
