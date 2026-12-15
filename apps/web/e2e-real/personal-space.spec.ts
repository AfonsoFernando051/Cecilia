import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { check } from './accessible';
import { SONG, signUp, expectActiveSpace } from './journeys';

async function expectPdf(
  page: Page,
  action: string,
  filename: RegExp,
  format: 'Com cifra' | 'Somente letra',
) {
  await page.getByRole('button', { name: 'Exportar PDF' }).click();
  await page.getByRole('button', { name: action }).click();
  const dialog = page.getByRole('dialog', { name: 'Formato do PDF' });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: format, exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(filename);
  const bytes = await readFile(await download.path());
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');

  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loading = getDocument({ data: new Uint8Array(bytes) });
  try {
    const pdf = await loading.promise;
    expect(pdf.numPages).toBe(2);
    const titles = [SONG, 'Comunhão de Teste'];
    for (const [index, title] of titles.entries()) {
      const { items } = await (await pdf.getPage(index + 1)).getTextContent();
      const text = items.map((item) => ('str' in item ? item.str : '')).join(' ');
      expect(text).toContain(title);
      expect(text).toContain('Letra fictícia de teste');
      expect(text).not.toContain(titles[1 - index]);
      const chords = /\bG\s+D\b/;
      if (format === 'Com cifra') {
        expect(text).toContain('Tom ·');
        expect(text).toMatch(chords);
      } else {
        expect(text).not.toContain('Tom ·');
        expect(text).not.toMatch(chords);
      }
    }
  } finally {
    await loading.destroy();
  }
}

test('someone who plays alone prepares an event without a ministry', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await signUp(page, 'Solo E2E', `solo-${Date.now()}@example.test`);

  // Nenhuma escolha depois do cadastro: o espaço pessoal já está aberto.
  await expect(page.getByRole('button', { name: 'Usar sozinho' })).toHaveCount(0);
  await expectActiveSpace(page, 'Meu espaço');

  await page.goto('/events/new');
  await page.getByLabel('Título').fill('Estudo da semana');
  await page.getByLabel('Data').fill('2027-01-10');
  await page.getByLabel('Local').fill('Em casa');
  await page.getByRole('button', { name: 'Criar evento' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Estudo da semana' })).toBeVisible();

  await page.getByRole('button', { name: 'Adicionar música em Entrada' }).click();
  await page
    .getByRole('dialog', { name: 'Adicionar música: Entrada' })
    .getByRole('button', { name: `Escolher ${SONG}` })
    .click();
  await page.getByRole('button', { name: 'Adicionar música em Comunhão', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Adicionar música: Comunhão' })
    .getByRole('button', { name: 'Escolher Comunhão de Teste' })
    .click();
  await expect(page.getByRole('button', { name: 'Exportar PDF' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Salvar rascunho' }).click();
  await expect(page.getByText('Rascunho salvo.')).toBeVisible();
  await expectPdf(page, 'Exportar rascunho salvo em PDF', /-rascunho\.pdf$/, 'Com cifra');
  await page.getByRole('button', { name: 'Publicar repertório' }).click();
  await page
    .getByRole('dialog', { name: 'Publicar repertório' })
    .getByRole('button', { name: 'Publicar', exact: true })
    .click();
  await expect(page.getByText('Repertório publicado.')).toBeVisible();
  await expectPdf(
    page,
    'Exportar revisão publicada em PDF',
    /-publicado-letra\.pdf$/,
    'Somente letra',
  );
  await page.goto('/downloads');
  await page.getByRole('button', { name: 'Baixar repertório' }).click();
  await expect(page.getByText(/Baixado · revisão 1/)).toBeVisible();

  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Seções' })
    .getByRole('link', { name: 'Ministério' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Meu espaço' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gerar convite' })).toHaveCount(0);
  await check(page, 'personal-space', 390);
});
