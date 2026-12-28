/** BR40: um repertório publicado aberto por link, visto, tocado, guardado e copiado. */
import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from './axe';
import { useDemoClock } from './demo-clock';
import { openSection } from './open-section';
import { chooseMinistry } from './choose-ministry';

// O link que a demonstração já traz da Missa das 10h da paróquia: abre depois de recarregar.
const LINK = '/shared-setlist#code=demo-missa-das-10h-compartilhada';

async function check(page: Page, width: number, name: string) {
  expect(await axeViolations(page), name).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    width,
  );
  await page.screenshot({ path: test.info().outputPath(`${name}-${width}.png`), fullPage: true });
}

for (const width of [360, 1440]) {
  test(`opens, plays and copies a shared repertoire at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await useDemoClock(page);

    // Quem não tem conta vê e toca (DEM-120).
    await page.goto(LINK);
    await expect(page.getByRole('heading', { level: 1, name: 'Missa das 10h' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Salvar como playlist' })).toHaveCount(0);
    await check(page, width, '00-visitor');
    await page.getByRole('button', { name: 'Tocar no modo músico' }).click();
    await expect(page.getByText('Compartilhado', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Sair do modo músico' }).click();

    // Para usar as músicas, entra ali mesmo, e o link continua valendo.
    await page.getByRole('button', { name: 'Já tenho conta' }).click();
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    await chooseMinistry(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Missa das 10h' })).toBeVisible();
    await expect(page.getByText(/^Compartilhado por /)).toBeVisible();
    const songs = page.getByRole('list', { name: 'Músicas do repertório' });
    await expect(songs.getByRole('listitem').first()).toBeVisible();
    await check(page, width, '01-shared');

    // Tocar lê do servidor, sem cópia no aparelho, na própria página do link.
    await page.getByRole('button', { name: 'Tocar no modo músico' }).click();
    await expect(page.getByText('Compartilhado', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await check(page, width, '02-musician');
    await page.getByRole('button', { name: 'Sair do modo músico' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Missa das 10h' })).toBeVisible();

    // Guardar as músicas numa playlist da conta.
    await page.getByRole('button', { name: 'Salvar como playlist' }).click();
    await expect(page.getByText('Playlist “Missa das 10h” criada.')).toBeVisible();

    // Um evento novo do mesmo tipo começa com o repertório no rascunho.
    await page.getByRole('link', { name: 'Criar evento com este repertório' }).click();
    await expect(page.getByText('Repertório: Missa das 10h')).toBeVisible();
    await expect(page.getByLabel('Título')).toHaveValue('Missa das 10h');
    await page.getByLabel('Data').fill('2026-12-20');
    await page.getByLabel('Local').fill('Capela (fictícia)');
    await check(page, width, '03-new-event');
    await page.getByRole('button', { name: 'Criar evento' }).click();
    await expect(page.getByText('Repertório copiado para o rascunho.')).toBeVisible();
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.getByText('Rascunho salvo.')).toBeVisible();
    await check(page, width, '04-copied');
  });

  test(`shares the published repertoire of an event at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    await chooseMinistry(page);
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();

    await openSection(page, 'Eventos');
    // A primeira Missa das 10h da lista é a de 6/12, a que tem repertório publicado.
    await page
      .getByRole('main')
      .getByRole('link', { name: /Missa das 10h/ })
      .first()
      .click();
    await expect(page.getByRole('heading', { level: 1, name: 'Missa das 10h' })).toBeVisible();
    const share = page.getByRole('region', { name: 'Compartilhar o repertório' });
    await expect(share.getByText(/^1 link ativo\./)).toBeVisible();
    await share.getByRole('button', { name: 'Gerar outro link' }).click();
    await expect(share.getByLabel('Link do repertório')).toHaveValue(
      /\/shared-setlist#code=[A-Za-z0-9_-]{32}$/,
    );
    await expect(share.getByText(/^2 links ativos\./)).toBeVisible();
    await check(page, width, '05-share');

    await share.getByRole('button', { name: 'Parar de compartilhar' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Parar' }).click();
    await expect(share.getByText('Nenhum link deste repertório abre mais.')).toBeVisible();
  });
}
