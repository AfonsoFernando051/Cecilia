import { expect, test, type Page } from '@playwright/test';
import { useDemoClock } from './demo-clock';
import { axeViolations } from './axe';
import { chooseMinistry } from './choose-ministry';
import { openSong } from './open-song';
const SIDEBAR_WIDTH = 1024;

/** Entra na demonstração e devolve o que as jornadas usam para navegar e conferir cada tela. */
async function openApp(page: Page, width: number, theme: 'light' | 'dark') {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ colorScheme: theme });
  const wide = width >= SIDEBAR_WIDTH;
  const nav = () => page.getByRole('navigation', { name: wide ? 'Principal' : 'Seções' });

  const check = async (name: string, heading: string | RegExp) => {
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    const violations = await axeViolations(page);
    expect(violations, name).toEqual([]);
    await page.screenshot({
      path: test.info().outputPath(`${name}-${theme}-${width}.png`),
      fullPage: true,
    });
  };
  const section = async (label: string) => nav().getByRole('link', { name: label }).click();
  // Abaixo de 1024 px, Calendário, Downloads e Apoiar ficam no Perfil.
  const secondary = async (label: string) => {
    const area = wide ? nav() : page.getByRole('navigation', { name: 'Mais seções' });
    // Já no Perfil, tocar nele de novo abriria uma segunda navegação junto com a do link.
    if (!wide && !(await area.isVisible())) await section('Perfil');
    await area.getByRole('link', { name: label }).click();
  };

  await useDemoClock(page);
  await page.goto('/sign-in');
  await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
  await chooseMinistry(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Olá, Ana' })).toBeVisible();
  return { wide, check, section, secondary };
}

// Três jornadas por largura: numa só, as varreduras de acessibilidade encostam no limite de 30 s.
for (const { width, theme } of [
  { width: 360, theme: 'light' },
  { width: 390, theme: 'dark' },
  { width: 768, theme: 'light' },
  { width: 1024, theme: 'dark' },
  { width: 1440, theme: 'light' },
] as const) {
  test(`home and event screens at ${width}px in ${theme} mode`, async ({ page }) => {
    const { wide, check, section } = await openApp(page, width, theme);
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
  });

  test(`library screens at ${width}px in ${theme} mode`, async ({ page }) => {
    const { wide, check, section } = await openApp(page, width, theme);
    await section('Biblioteca');
    await check('library', 'Biblioteca');
    await page.getByRole('link', { name: /Caminho de Vigília/ }).click();
    await check('song', 'Caminho de Vigília');
    // Quem enviou a música propõe uma correção; ela fica em moderação.
    if (wide) await section('Biblioteca');
    else await page.getByRole('link', { name: 'Voltar para Biblioteca' }).click();
    await openSong(page, 'Luz da Manhã');
    await page.getByRole('link', { name: 'Propor correção' }).click();
    await check('new-version', 'Correção');
    await page.getByRole('checkbox', { name: /Declaro que tenho autorização/ }).check();
    await page.getByRole('button', { name: 'Enviar para moderação' }).click();
    await expect(page.getByText('Correção em moderação')).toBeVisible();
    await check('song-proposal', 'Luz da Manhã');
    if (wide) await section('Biblioteca');
    else await page.getByRole('link', { name: 'Voltar para Biblioteca' }).click();
    await page.getByRole('link', { name: 'Contribuir com cifra' }).click();
    await page
      .getByLabel('Cifra em ChordPro')
      .fill('{soc: Refrão}\n[G]Letra fictícia de [D]teste\n[x');
    await check('editor', 'Nova cifra');
    // Sair com a cifra pela metade não prende a pessoa no editor.
    if (wide) await section('Início');
    else await page.getByRole('link', { name: 'Voltar para Biblioteca' }).click();
    await section('Ministério');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Ministério de Música Exemplo' }),
    ).toBeVisible();
  });

  test(`ministry and account screens at ${width}px in ${theme} mode`, async ({ page }) => {
    const { check, section, secondary } = await openApp(page, width, theme);
    await section('Ministério');
    await check('ministry', 'Ministério de Música Exemplo');

    await section('Perfil');
    await check('profile', 'Ana Ribeiro');
    await secondary('Calendário');
    await page.getByRole('button', { name: 'Próximo mês' }).click();
    await page.getByRole('button', { name: /^6 de dezembro/ }).click();
    await check('calendar', 'Calendário litúrgico');
    await secondary('Downloads');
    await check('downloads', 'Downloads');
    await secondary('Baixar o app');
    await check('android', 'Baixar o app');
    await secondary('Apoiar o Cecília');
    await check('support', 'Apoiar o Cecília');
  });
}
