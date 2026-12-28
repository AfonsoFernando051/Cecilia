/** RF05, RF06: achar uma cifra pela busca ou explorando, e voltar ao mesmo ponto. */
import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from './axe';
import { useDemoClock } from './demo-clock';

async function openLibrary(page: Page, width: number) {
  await useDemoClock(page);
  await page.goto('/sign-in');
  await page.getByRole('button', { name: /Carla Souza/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
  const section = page.getByRole('navigation', { name: width >= 1024 ? 'Principal' : 'Seções' });
  await section.getByRole('link', { name: 'Biblioteca' }).click();
  await expect(page.getByRole('list', { name: 'Momentos da missa' })).toBeVisible();
}

for (const { width, theme } of [
  { width: 390, theme: 'light' },
  { width: 390, theme: 'dark' },
  { width: 1440, theme: 'light' },
  { width: 1440, theme: 'dark' },
] as const) {
  test(`finds songs in the library at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    const check = async (name: string) => {
      expect(await axeViolations(page), name).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await page.screenshot({
        path: test.info().outputPath(`${name}-${width}-${theme}.png`),
        fullPage: true,
      });
    };
    const search = page.getByRole('searchbox', { name: 'Buscar por título ou artista' });
    const results = page.getByRole('list', { name: 'Músicas', exact: true });
    await openLibrary(page, width);
    await check('home');

    // Categoria pelo teclado, com o foco à vista.
    await search.focus();
    await page.keyboard.press('Tab');
    const mass = page
      .getByRole('list', { name: 'Explore por categoria' })
      .getByRole('link', { name: 'Missa' });
    await expect(mass).toBeFocused();
    expect(await mass.evaluate((node) => getComputedStyle(node).outlineStyle)).toBe('solid');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/songs\?theme=mass$/);
    await expect(results).toBeVisible();
    await check('category');

    // Nos resultados a categoria continua nos mesmos botões, e não numa lista de opções.
    const categories = page.getByRole('group', { name: 'Categoria' });
    await expect(categories.getByRole('button', { name: 'Missa', pressed: true })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Categoria' })).toHaveCount(0);
    await categories.getByRole('button', { name: 'Adoração' }).click();
    await expect(page).toHaveURL(/\/songs\?theme=adoration$/);
    await expect(categories.getByRole('button', { name: 'Adoração', pressed: true })).toBeVisible();

    // O "Voltar" do navegador volta à descoberta e avança aos resultados.
    await page.goBack();
    await expect(page.getByRole('list', { name: 'Explore por categoria' })).toBeVisible();
    await page.goForward();
    await expect(results).toBeVisible();
    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await expect(page).toHaveURL(/\/songs$/);

    // Momento da missa.
    await page.getByRole('link', { name: 'Ofertório' }).click();
    await expect(page).toHaveURL(/theme=mass&moment=offertory/);
    await expect(results.getByRole('listitem')).toHaveCount(2);
    await expect(
      page.getByRole('group', { name: 'Momento' }).getByRole('button', {
        name: 'Ofertório',
        pressed: true,
      }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Limpar filtros' }).click();

    // Tempo litúrgico da missa: o início o oferece, como os resultados da Missa.
    await page
      .getByRole('list', { name: 'Tempos litúrgicos' })
      .getByRole('link', { name: 'Advento' })
      .click();
    await expect(page).toHaveURL(/theme=mass&season=advent/);
    await expect(results.getByRole('listitem')).toHaveCount(2);
    await expect(
      page.getByRole('group', { name: 'Tempo litúrgico' }).getByRole('button', {
        name: 'Advento',
        pressed: true,
      }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Limpar filtros' }).click();

    // Paginação do acervo inteiro, voltando da cifra para a mesma página.
    await page.getByRole('link', { name: /^Ver todas as \d+ músicas$/ }).click();
    await page.getByRole('button', { name: 'Próxima página' }).click();
    await expect(page.getByText(/Página 2 de 2/)).toBeVisible();
    // A página muda antes dos dados. O total só reaparece quando sai a lista anterior.
    await expect(page.getByText(/^[\d.]+ músicas$/)).toBeVisible();
    const second = results.getByRole('link').first();
    const title = await second.locator('span span').first().innerText();
    await second.click();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await page.goBack();
    await expect(page.getByText(/Página 2 de 2/)).toBeVisible();
    await results.getByRole('link').first().click();
    await page.getByRole('link', { name: 'Voltar para Biblioteca' }).click();
    await expect(page).toHaveURL(/\/songs\?page=2&view=all$/);
    await expect(page.getByText(/Página 2 de 2/)).toBeVisible();

    // Busca: a digitação continua no campo e os resultados tomam a tela.
    await page.getByRole('button', { name: 'Explorar a Biblioteca' }).click();
    await search.pressSequentially('comunhao', { delay: 60 });
    await expect(page).toHaveURL(/\/songs\?q=comunhao$/);
    await expect(search).toBeFocused();
    await expect(search).toHaveValue('comunhao');
    await expect(results.getByRole('listitem')).toHaveCount(1);
    await check('search');
    await search.fill('nada disso');
    await expect(page.getByText('Nenhuma música encontrada')).toBeVisible();
    await check('empty');
  });
}

test('opens a song touched before the typing pause ends (DEM-115)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openLibrary(page, 1440);
  const search = page.getByRole('searchbox', { name: 'Buscar por título ou artista' });
  await search.fill('vigilia');
  await expect(page).toHaveURL(/q=vigilia$/);
  const song = page.getByRole('link', { name: /Caminho de Vigília/ });
  await expect(song).toBeVisible();
  // Com a rede lenta, a pausa termina com a ida para a música ainda em curso.
  await page.route(/\/songs\/[^?]+\?/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    await route.continue();
  });

  await search.press('End');
  await search.pressSequentially(' x');
  // O toque sai na mesma hora, sem as esperas do `click` do Playwright.
  await song.evaluate((link: HTMLElement) => link.click());

  await expect(page).toHaveURL(/\/songs\/[^?]+\?back=/);
  await expect(page.getByRole('heading', { level: 1, name: 'Caminho de Vigília' })).toBeVisible();
});

for (const width of [320, 1440]) {
  test(`filters the songs of an artist, and comes back to them, at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await openLibrary(page, width);
    await page.getByRole('searchbox', { name: 'Buscar por título ou artista' }).fill('grupo');
    await page.getByRole('link', { name: /^Grupo Exemplo/ }).click();
    const songs = page.getByRole('list', { name: 'Músicas do artista' });
    await expect(songs.getByRole('listitem')).toHaveCount(10);

    await page.getByRole('button', { name: 'Missa', exact: true }).click();
    await page.getByRole('button', { name: 'Ofertório' }).click();
    await expect(songs.getByRole('listitem')).toHaveCount(2);
    await page.getByRole('searchbox', { name: 'Buscar nas músicas deste artista' }).fill('pao');
    await expect(songs.getByRole('listitem')).toHaveCount(1);
    expect(await axeViolations(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.screenshot({ path: test.info().outputPath(`artist-${width}.png`), fullPage: true });

    await songs.getByRole('link', { name: /Pão e Vinho/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Pão e Vinho' })).toBeVisible();
    await page.goBack();
    await expect(songs.getByRole('listitem')).toHaveCount(1);
    await expect(page).toHaveURL(/\?q=pao&theme=mass&moment=offertory&back=/);

    await page.getByRole('link', { name: 'Voltar para a biblioteca' }).click();
    await expect(page).toHaveURL(/\/songs\?q=grupo$/);
  });
}

for (const width of [320, 1440]) {
  test(`goes from a song to its versions and lyrics, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openLibrary(page, width);
    const check = async (name: string) => {
      expect(await axeViolations(page), name).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await page.screenshot({
        path: test.info().outputPath(`${name}-${width}.png`),
        fullPage: name !== 'versions-open',
      });
    };
    await page.getByRole('searchbox', { name: 'Buscar por título ou artista' }).fill('gratidao');
    await expect(page).toHaveURL(/q=gratidao$/);
    await expect(page.getByText('Versão simplificada')).toBeVisible();
    await check('versions-library');

    await page.getByRole('link', { name: /Gratidão.*Coro Exemplo/ }).click();
    const field = page.getByRole('button', { name: /^Versões/ });
    await field.click();
    await check('versions-open');
    await page.getByRole('link', { name: /Simplificada/ }).click();
    await expect(page).toHaveURL(/\/songs\/song-gratitude-simplified\?back=/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await check('versions-simplified');

    await field.click();
    await page.getByRole('link', { name: 'Só a letra' }).click();
    await expect(page).toHaveURL(/\?view=lyrics&back=/);
    await expect(page.getByLabel('Tom para leitura')).toHaveCount(0);
    await check('versions-lyrics');
    await page.getByRole('link', { name: 'Abrir no modo músico' }).click();
    await expect(page).toHaveURL(/\/play\/song\/song-gratitude-simplified\?view=lyrics/);
    await expect(page.getByText('Só a letra')).toBeVisible();
    await check('versions-stage');
  });
}
