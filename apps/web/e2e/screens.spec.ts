import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { useDemoClock } from './demo-clock';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const SIDEBAR_WIDTH = 1024;

for (const { width, theme } of [
  { width: 360, theme: 'light' },
  { width: 390, theme: 'dark' },
  { width: 768, theme: 'light' },
  { width: 1024, theme: 'dark' },
  { width: 1440, theme: 'light' },
] as const) {
  test(`main screens at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    const wide = width >= SIDEBAR_WIDTH;
    const nav = (target: Page = page) =>
      target.getByRole('navigation', { name: wide ? 'Principal' : 'Seções' });

    const check = async (name: string, heading: string | RegExp) => {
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
    const section = async (label: string) => nav().getByRole('link', { name: label }).click();
    // Abaixo de 1024 px, Calendário, Downloads e Planos ficam no Perfil.
    const secondary = async (label: string) => {
      if (!wide) await section('Perfil');
      const area = wide ? nav() : page.getByRole('navigation', { name: 'Mais seções' });
      await area.getByRole('link', { name: label }).click();
    };

    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    await check('dashboard', 'Olá, Ana');

    await section('Eventos');
    await check('events', 'Eventos');
    await page
      .getByRole('link', { name: /Missa das 10h/ })
      .first()
      .click();
    await page.getByRole('link', { name: 'Editar evento' }).click();
    await expect(page.getByLabel('Título')).toHaveValue('Missa das 10h');
    await check('event-edit', 'Editar evento');
    await page.getByLabel('Local').fill('Capela do ensaio (fictícia)');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText('Capela do ensaio (fictícia)')).toBeVisible();
    if (!wide) await page.getByRole('link', { name: 'Voltar para Eventos' }).click();

    await section('Biblioteca');
    await check('library', 'Biblioteca');
    await page.getByRole('link', { name: /Caminho de Vigília/ }).click();
    await check('song', 'Caminho de Vigília');
    // Quem enviou a música propõe uma nova versão; ela fica em moderação.
    if (wide) await section('Biblioteca');
    else await page.getByRole('link', { name: 'Voltar para Biblioteca' }).click();
    await page.getByLabel('Buscar por título ou artista').fill('Luz da Manhã');
    await page.getByRole('link', { name: /Luz da Manhã/ }).click();
    await page.getByRole('link', { name: 'Propor nova versão' }).click();
    await check('new-version', 'Nova versão');
    await page.getByRole('checkbox', { name: /Declaro que tenho autorização/ }).check();
    await page.getByRole('button', { name: 'Enviar para moderação' }).click();
    await expect(page.getByText('Nova versão em moderação')).toBeVisible();
    await check('song-proposal', 'Luz da Manhã');
    if (wide) await section('Biblioteca');
    else await page.getByRole('link', { name: 'Voltar para Biblioteca' }).click();
    await page.getByRole('link', { name: 'Contribuir com cifra' }).click();
    await page
      .getByLabel('Cifra em ChordPro')
      .fill('{soc: Refrão}\n[G]Letra fictícia de [D]teste\n[x');
    await check('editor', 'Nova cifra');
    if (wide) await section('Início');
    else await page.getByRole('link', { name: 'Voltar para Biblioteca' }).click();

    await section('Ministério');
    await check('ministry', 'Ministério de Música Exemplo');

    await section('Perfil');
    await check('profile', 'Perfil');
    await secondary('Calendário');
    await page.getByRole('button', { name: 'Próximo mês' }).click();
    await page.getByRole('button', { name: /^6 de dezembro/ }).click();
    await check('calendar', 'Calendário litúrgico');
    await secondary('Downloads');
    await check('downloads', 'Downloads');
    await secondary('Planos');
    await check('plans', 'Planos');
  });
}
