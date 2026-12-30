import { expect, test, type Page } from '@playwright/test';
import { useDemoClock } from './demo-clock';
import { axeViolations } from './axe';
import { chooseMinistry } from './choose-ministry';
import { openKeyPanel } from './open-key-panel';

async function expectAccessible(page: Page) {
  const violations = await axeViolations(page);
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
    await chooseMinistry(page);

    await expect(page.getByRole('heading', { level: 1, name: 'Olá, Ana' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Agenda a seguir' })).toBeVisible();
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
    await page.getByRole('button', { name: 'Adicionar música em Entrada' }).click();
    const picker = page.getByRole('dialog', { name: 'Adicionar música: Entrada' });
    await expect(picker.getByText('Indicada para o momento').first()).toBeVisible();
    await expectAccessible(page);
    await shot('04-suggestions');
    await picker.getByRole('button', { name: 'Escolher Caminho de Vigília' }).click();

    await page.getByRole('button', { name: 'Adicionar música em Comunhão' }).click();
    await page
      .getByRole('dialog', { name: 'Adicionar música: Comunhão' })
      .getByRole('button', { name: 'Escolher Comunhão Serena' })
      .click();

    await page.getByLabel('Tom de Caminho de Vigília').selectOption('E');
    // Subir, descer, repetir, mudar de momento e remover ficam no menu de cada música.
    await page.getByRole('button', { name: 'Mais ações de Caminho de Vigília' }).click();
    await expect(
      page.getByRole('button', { name: 'Mudar momento de Caminho de Vigília' }),
    ).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await expectNoHorizontalScroll(page, width);
    await shot('05-setlist');

    await page.getByRole('button', { name: 'Publicar repertório' }).click();
    await page.getByRole('button', { name: 'Publicar (simulado)' }).click();
    await expect(page.getByText('Publicado: revisão 1')).toBeVisible();

    await page.getByRole('button', { name: 'Baixar para tocar sem internet (simulado)' }).click();
    await expect(page.getByText(/Baixado · revisão 1/)).toBeVisible();
    await shot('06-published');

    // O título da música abre o modo músico nela; a saída volta ao evento (RF46).
    await page.getByRole('main').getByRole('link', { name: 'Comunhão Serena' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Comunhão Serena' })).toBeVisible();
    await page.getByRole('link', { name: 'Sair do modo músico' }).click();

    await page.getByRole('link', { name: 'Abrir modo músico' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Caminho de Vigília' })).toBeVisible();
    await expect(page.getByText('Cópia baixada')).toBeVisible();
    await openKeyPanel(page);
    await expect(page.getByLabel('Tom', { exact: true })).toHaveValue('E');
    // O nome do acorde também aparece nos desenhos acima da cifra.
    await expect(page.locator('.chord-sheet').getByText('B/D#', { exact: true })).toBeVisible();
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
