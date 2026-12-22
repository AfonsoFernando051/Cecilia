/** BR19: ouvir a música pelo link dela, na Biblioteca e no Modo ensaio. */
import { expect, test } from '@playwright/test';
import { useDemoClock } from './demo-clock';
import { axeViolations } from './axe';
import { chooseMinistry } from './choose-ministry';
const VIDEO = 'https://youtu.be/abcDEF12_-3';

for (const width of [390, 1440]) {
  test(`listens to a song at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 900 });
    // O teste não sai para a internet: o serviço é respondido aqui.
    await context.route('https://youtu.be/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>video</title>' }),
    );
    const check = async (name: string) => {
      const violations = await axeViolations(page);
      expect(violations, name).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await page.screenshot({ path: test.info().outputPath(`${name}-${width}.png`) });
    };
    const section = page.getByRole('navigation', { name: width >= 1024 ? 'Principal' : 'Seções' });

    const openSong = async () => {
      await section.getByRole('link', { name: 'Biblioteca' }).click();
      await page.getByLabel('Buscar por título ou artista').fill('Luz da Manhã');
      await page.getByRole('link', { name: /Luz da Manhã/ }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeVisible();
    };

    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    await chooseMinistry(page);
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();

    // Quem enviou a música propõe o link com uma nova versão (BR19, ADR-034); a página da
    // música não edita link, nem para a moderação (ADR-039).
    await openSong();
    await expect(page.getByLabel(/Link do YouTube/)).toHaveCount(0);
    await page.getByRole('link', { name: 'Propor nova versão' }).click();
    await page.getByLabel('Link do YouTube (opcional)').fill(VIDEO);
    await page.getByRole('checkbox', { name: /Declaro que tenho autorização/ }).check();
    await page.getByRole('button', { name: 'Enviar para moderação' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Abrir no YouTube' })).toHaveCount(0);

    // A moderação aprova a versão, e o link passa a valer na música.
    await page.getByRole('button', { name: 'Ferramentas da demonstração' }).click();
    await page.getByLabel('Conta em uso').selectOption({ label: 'Carla Souza' });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: 'Olá, Carla' })).toBeVisible();
    await chooseMinistry(page);
    // Os dados da demonstração vivem em memória: navegar sem recarregar a página.
    if (width < 1024) await section.getByRole('link', { name: 'Perfil' }).click();
    await page.getByRole('link', { name: 'Moderação' }).click();
    await page.getByRole('link', { name: 'Luz da Manhã' }).click();
    await page.getByRole('button', { name: 'Aprovar e publicar' }).click();
    await expect(page.getByText('Cifra aprovada e publicada.')).toBeVisible();
    // A análise é tela de detalhe: em tela estreita não tem a barra de seções.
    await page.getByRole('link', { name: 'Voltar à fila' }).click();

    await openSong();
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
    await stage.getByRole('button', { name: 'Ajustes de leitura' }).click();
    await stage.getByRole('checkbox', { name: 'Modo ensaio' }).check();
    await expect(rehearse).toBeVisible();
    await check('stage');
    await page.keyboard.press('Escape');

    await context.setOffline(true);
    await expect(rehearse).toBeDisabled();
    await expect(stage.getByText('A mídia precisa de internet.')).toBeVisible();
    await check('stage-offline');
    await stage.getByRole('button', { name: 'Próxima' }).click();
    await expect(stage.getByText('2 de 8')).toBeVisible();
  });
}
