import { expect, test, type Page } from '@playwright/test';
import { buildTextPdf } from '../src/test/text-pdf';
import { useDemoClock } from './demo-clock';
import { axeViolations } from './axe';
const SIDEBAR_WIDTH = 1024;

/** Cifra fictícia no formato comum dos PDFs: acordes na linha de cima da letra. */
const CHORD_SHEET = Buffer.from(
  buildTextPdf([
    'Canto da Luz (letra fictícia)',
    'Tom: D',
    '',
    '[Intro] D  A',
    '',
    'D              A/C#',
    'Luz que brilha no caminho',
    '',
    '[Refrão]',
    'G         A',
    'Canta o povo reunido',
  ]),
);

async function openNewChordSheet(page: Page, wide: boolean) {
  await useDemoClock(page);
  await page.goto('/sign-in');
  await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
  await page
    .getByRole('navigation', { name: wide ? 'Principal' : 'Seções' })
    .getByRole('link', { name: 'Biblioteca' })
    .click();
  await page.getByRole('link', { name: 'Contribuir com cifra' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Nova cifra' })).toBeVisible();
}

for (const { width, theme } of [
  { width: 390, theme: 'dark' },
  { width: 1440, theme: 'light' },
] as const) {
  test(`imports a chord sheet from a PDF at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await openNewChordSheet(page, width >= SIDEBAR_WIDTH);
    // O campo de arquivo fica oculto no rótulo-botão: o foco do teclado aparece no rótulo.
    const button = page.locator('label').filter({ hasText: 'Importar de PDF' });
    const ring = () => button.evaluate((label) => getComputedStyle(label).boxShadow);
    expect(await ring()).toBe('none');
    await page.getByLabel('Tom original').focus();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Importar de PDF')).toBeFocused();
    expect(await ring()).not.toBe('none');

    await page.getByLabel('Importar de PDF').setInputFiles({
      name: 'canto-da-luz.pdf',
      mimeType: 'application/pdf',
      buffer: CHORD_SHEET,
    });

    await expect(page.getByText(/Cifra importada de "canto-da-luz.pdf"/)).toBeVisible();
    await expect(page.getByLabel('Cifra em ChordPro')).toHaveValue(
      [
        '{comment: Intro}',
        '[D] [A]',
        '',
        '[D]Luz que brilha [A/C#]no caminho',
        '',
        '{start_of_chorus: Refrão}',
        '[G]Canta o po[A]vo reunido',
        '{end_of_chorus}',
      ].join('\n'),
    );
    // A primeira linha da folha é o título: vai para o campo, e não para a cifra.
    await expect(page.getByLabel('Título')).toHaveValue('Canto da Luz (letra fictícia)');
    await expect(page.getByLabel('Tom original')).toHaveValue('D');
    await expect(
      page.getByRole('group', { name: 'D, Luz que brilha, A/C#, no caminho' }),
    ).toBeVisible();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    const violations = await axeViolations(page);
    expect(violations).toEqual([]);
    await page.screenshot({
      path: test.info().outputPath(`pdf-import-${theme}-${width}.png`),
      fullPage: true,
    });

    await page.getByLabel('Título').fill('Canto da Luz');
    await page.getByLabel('Artista ou autor').fill('Autor fictício');
    await page.getByRole('checkbox', { name: /Declaro que tenho autorização/ }).check();
    await page.getByRole('button', { name: 'Enviar para moderação' }).click();
    await expect(page.getByText(/aguarda moderação/)).toBeVisible();
  });
}

test('explains that a file that is not a PDF cannot be read', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openNewChordSheet(page, true);

  await page.getByLabel('Importar de PDF').setInputFiles({
    name: 'anotacoes.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('Luz do dia'),
  });

  // O Next também anuncia a rota num `role="alert"`; o aviso é o que cita o arquivo.
  await expect(page.getByRole('alert').filter({ hasText: 'anotacoes.pdf' })).toHaveText(
    'Não foi possível ler "anotacoes.pdf" como PDF.',
  );
  await expect(page.getByLabel('Cifra em ChordPro')).toHaveValue('');
});
