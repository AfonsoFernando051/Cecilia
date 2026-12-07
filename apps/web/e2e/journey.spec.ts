import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { useDemoClock } from './demo-clock';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(violations).toEqual([]);
}

async function expectNoHorizontalScroll(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    width,
  );
}

for (const { width, theme } of [
  { width: 390, theme: 'light' },
  { width: 1440, theme: 'dark' },
] as const) {
  test(`main journey at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    const shot = (name: string) =>
      page.screenshot({
        path: test.info().outputPath(`${name}-${theme}-${width}.png`),
        fullPage: true,
      });
    // A sessão simulada vive em memória: toda a jornada usa navegação interna.
    const backToEvents = async () => {
      if (width < 1024) await page.getByRole('link', { name: 'Voltar para Eventos' }).click();
      else
        await page
          .getByRole('navigation', { name: 'Principal' })
          .getByRole('link', { name: 'Eventos' })
          .click();
    };

    await useDemoClock(page);
    await page.goto('/sign-in');
    await expectAccessible(page);
    await shot('01-sign-in');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();

    await expect(page.getByRole('heading', { level: 1, name: 'Olá, Ana' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Próximos eventos' })).toBeVisible();
    await expectAccessible(page);
    await expectNoHorizontalScroll(page, width);
    await shot('02-dashboard');

    await page.getByRole('link', { name: 'Novo evento' }).click();
    await page.getByLabel('Título').fill('Missa de demonstração');
    await page.getByLabel('Data').fill('2026-12-20');
    await page.getByLabel('Local').fill('Igreja matriz (fictícia)');
    await expect(page.getByText('Domingo de exemplo do Advento IV')).toBeVisible();
    await shot('03-new-event');
    await page.getByRole('button', { name: 'Criar evento' }).click();

    await expect(
      page.getByRole('heading', { level: 1, name: 'Missa de demonstração' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Adicionar em Entrada' }).click();
    const picker = page.getByRole('dialog', { name: 'Adicionar música: Entrada' });
    await expect(picker.getByText('Indicada para o momento').first()).toBeVisible();
    await expectAccessible(page);
    await shot('04-suggestions');
    await picker.getByRole('button', { name: 'Escolher Caminho de Vigília' }).click();

    await page.getByRole('button', { name: 'Adicionar em Comunhão' }).click();
    await page
      .getByRole('dialog', { name: 'Adicionar música: Comunhão' })
      .getByRole('button', { name: 'Escolher Comunhão Serena' })
      .click();

    await page.getByLabel('Tom de Caminho de Vigília').selectOption('E');
    await page.getByRole('button', { name: 'Descer Caminho de Vigília' }).click();
    await page.getByRole('button', { name: 'Subir Caminho de Vigília' }).click();
    await expectAccessible(page);
    await expectNoHorizontalScroll(page, width);
    await shot('05-setlist');

    await page.getByRole('button', { name: 'Publicar repertório' }).click();
    await page.getByRole('button', { name: 'Publicar (simulado)' }).click();
    await expect(page.getByText('Publicado: revisão 1')).toBeVisible();

    await page.getByRole('button', { name: 'Baixar repertório (simulado)' }).click();
    await expect(page.getByText(/Baixado · revisão 1/)).toBeVisible();
    await shot('06-published');

    await page.getByRole('link', { name: 'Abrir modo músico' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Caminho de Vigília' })).toBeVisible();
    await expect(page.getByText('Cópia baixada')).toBeVisible();
    await expect(page.getByLabel('Tom', { exact: true })).toHaveValue('E');
    await expect(page.getByText('B/D#', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Subir meio tom' }).click();
    await expect(page.getByText(/Tom pessoal/)).toBeVisible();
    await expectAccessible(page);
    await expectNoHorizontalScroll(page, width);
    await shot('07-musician');
    await page.getByRole('button', { name: 'Próxima' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Comunhão Serena' })).toBeVisible();

    await page.getByRole('link', { name: 'Sair do modo músico' }).click();
    await backToEvents();
    await expect(
      page
        .getByRole('list', { name: 'Próximos eventos' })
        .getByRole('link', { name: /Missa de demonstração/ }),
    ).toBeVisible();
    await expectAccessible(page);
    await expectNoHorizontalScroll(page, width);
    await shot('08-events');
  });
}
