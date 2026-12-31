/** BR28, RF32: abrir uma música da Biblioteca direto no modo músico, sem repertório. */
import { expect, test } from '@playwright/test';
import { useDemoClock } from './demo-clock';
import { axeViolations } from './axe';
import { openSong } from './open-song';
import { openKeyPanel } from './open-key-panel';

for (const width of [360, 390, 768, 1024, 1440]) {
  test(`plays a library song in musician mode at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Carla Souza/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();

    // O modo demonstração guarda a sessão em memória: a navegação segue pelo app.
    const section = page.getByRole('navigation', { name: width >= 1024 ? 'Principal' : 'Seções' });
    await section.getByRole('link', { name: 'Biblioteca' }).click();
    await openSong(page, 'Luz da Manhã');
    await page.getByRole('link', { name: 'Abrir no modo músico' }).click();

    const stage = page.getByTestId('stage');
    await expect(stage.getByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeVisible();
    await expect(page).toHaveURL(/\/play\/song\//);
    // Sem repertório: nada de posição nem de navegação entre músicas.
    await expect(stage.getByRole('button', { name: 'Próxima' })).toHaveCount(0);
    // O nome do acorde também aparece nos desenhos acima da cifra.
    const sheet = stage.locator('.chord-sheet');
    const diagrams = stage.getByRole('region', { name: 'Acordes da música' });
    await expect(sheet.getByText('D/F#')).toBeVisible();
    await expect(diagrams.getByRole('img', { name: /^D\/F#: / })).toBeVisible();

    // BR53: o acorde do tom soa por dois segundos e o botão volta sozinho.
    await openKeyPanel(page);
    await stage.getByRole('button', { name: 'Dar o tom de Sol maior' }).click();
    await expect(stage.getByRole('button', { name: 'Parar o som' })).toBeVisible();
    await expect(stage.getByRole('button', { name: 'Dar o tom de Sol maior' })).toBeVisible();

    await stage.getByLabel('Tom', { exact: true }).selectOption('A');
    await expect(sheet.getByText('E/G#')).toBeVisible();
    await expect(diagrams.getByRole('img', { name: /^E\/G#: / })).toBeVisible();
    await expect(stage.getByText('Tom pessoal (original: G)')).toBeVisible();
    await stage.getByRole('button', { name: 'Voltar ao tom original' }).click();
    await expect(sheet.getByText('D/F#')).toBeVisible();

    expect(await axeViolations(page)).toEqual([]);
    // A cifra se lê sem rolagem horizontal.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.screenshot({ path: test.info().outputPath(`song-musician-${width}.png`) });

    await stage.getByRole('link', { name: 'Sair do modo músico' }).click();
    await expect(page).toHaveURL(/\/songs\/[^/]+$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeVisible();
  });
}

/** BR37, RF38: esconder e mostrar riffs e dedilhados no modo músico. */
for (const width of [360, 1440]) {
  test(`hides the riffs and fingerpicking of a song at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Carla Souza/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();

    const section = page.getByRole('navigation', { name: width >= 1024 ? 'Principal' : 'Seções' });
    await section.getByRole('link', { name: 'Biblioteca' }).click();
    await openSong(page, 'Roda de Violão');
    await page.getByRole('link', { name: 'Abrir no modo músico' }).click();

    const stage = page.getByTestId('stage');
    await expect(
      stage.getByRole('heading', { level: 1, name: 'Roda de Violão de Exemplo' }),
    ).toBeVisible();
    const sheet = stage.locator('.chord-sheet');
    const staff = sheet.getByText('G|-------0-2-0-----|');
    const riffs = stage.getByRole('checkbox', { name: 'Mostrar riffs e dedilhados' });
    await stage.getByRole('button', { name: 'Ajustes de leitura' }).click();
    await expect(riffs).toBeChecked();
    await expect(staff).toBeVisible();
    await expect(sheet.getByText('Tab - Riff')).toBeVisible();

    await riffs.uncheck();
    await expect(staff).toHaveCount(0);
    await expect(sheet.getByText('Tab - Riff')).toHaveCount(0);
    await expect(sheet.getByText('Dedilhado - Final')).toHaveCount(0);
    await expect(sheet.getByText('Intro')).toBeVisible();
    await expect(sheet.getByRole('group', { name: /Canção de exemplo para a/ })).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.screenshot({ path: test.info().outputPath(`song-musician-riffs-${width}.png`) });

    await riffs.check();
    await expect(staff).toBeVisible();
  });
}

/** BR86, RF68: mudar a forma de um acorde, lembrada no navegador. */
for (const width of [390, 1440]) {
  test(`changes the shape of a chord at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await useDemoClock(page);
    const openStage = async () => {
      await page.goto('/sign-in');
      await page.getByRole('button', { name: /Carla Souza/ }).click();
      await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
      const section = page.getByRole('navigation', {
        name: width >= 1024 ? 'Principal' : 'Seções',
      });
      await section.getByRole('link', { name: 'Biblioteca' }).click();
      await openSong(page, 'Luz da Manhã');
      await page.getByRole('link', { name: 'Abrir no modo músico' }).click();
    };
    await openStage();
    // A página da Biblioteca, que fica à vista até o palco abrir, também tem os desenhos.
    const diagrams = page.getByTestId('stage').getByRole('region', { name: 'Acordes da música' });
    const reference = diagrams.getByRole('img', { name: /^G: corda 6 na casa 3/ });
    await expect(reference).toBeVisible();

    // O desenho inteiro responde ao toque, não só o texto embaixo dele.
    const box = await reference.boundingBox();
    if (!box) throw new Error('sem desenho');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

    const second = diagrams.getByRole('button', { name: /^Forma 2\/\d de G\./ });
    await expect(second).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
    await page.screenshot({ path: test.info().outputPath(`chord-shape-${width}.png`) });

    await openStage();
    await expect(second).toBeVisible();
  });
}
