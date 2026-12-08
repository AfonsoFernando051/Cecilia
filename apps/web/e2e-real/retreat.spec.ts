/**
 * ADR-025 com dados reais: o retiro, o período e os momentos com várias músicas atravessam a
 * API, o PostgreSQL e a revisão publicada, e continuam lá depois de recarregar.
 */
import { expect, test, type Page } from '@playwright/test';
import { check } from './accessible';
import { signUp, SONG } from './journeys';

const SECOND_SONG = 'Comunhão de Teste';
const VIDEO = 'https://youtu.be/abcDEF12_-3';
// A API real usa o relógio de verdade: um ano distante não vira "ano atual" nem passado.
const PERIOD = 'Sexta-feira, 9 de janeiro de 2099 a domingo, 11 de janeiro de 2099';

async function choose(page: Page, moment: string, song: string) {
  const dialog = page.getByRole('dialog', { name: `Adicionar música: ${moment}` });
  await dialog.getByLabel('Buscar no catálogo').fill(song);
  await dialog.getByRole('button', { name: `Escolher ${song}` }).click();
  await expect(dialog).toBeHidden();
}

for (const width of [390, 1440]) {
  test(`a retreat is prepared, kept and played at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await signUp(page, 'Pessoa do retiro', `retiro-${width}-${Date.now()}@example.test`);
    await page.getByLabel('Nome do ministério').fill('Coro do retiro');
    await page.getByRole('button', { name: 'Criar ministério' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();

    await page.goto('/events/new');
    await page.getByLabel('Tipo de evento').selectOption('retreat');
    await page.getByLabel('Título').fill('Retiro de teste');
    await page.getByLabel('Data de início').fill('2099-01-09');
    await page.getByLabel('Data de término').fill('2099-01-11');
    await page.getByLabel('Horário de término').fill('16:00');
    await page.getByLabel('Local').fill('Casa de retiros (fictícia)');
    await page.getByRole('button', { name: 'Criar evento' }).click();
    const main = page.getByRole('main');
    await expect(main.getByText(PERIOD)).toBeVisible();

    await page.getByLabel('Nome do novo momento').fill('Adoração');
    await page.getByRole('button', { name: 'Escolher a primeira música' }).click();
    await choose(page, 'Adoração', SONG);
    await page.getByRole('button', { name: 'Adicionar música em Adoração' }).click();
    await choose(page, 'Adoração', SECOND_SONG);
    await page.getByLabel('Nome do novo momento').fill('Envio');
    await page.getByRole('button', { name: 'Escolher a primeira música' }).click();
    await choose(page, 'Envio', SONG);
    await page.getByRole('button', { name: 'Subir o momento Envio' }).click();
    await page.getByRole('button', { name: 'Renomear o momento Envio' }).click();
    await page.getByLabel('Novo nome de Envio').fill('Acolhida');
    await page.getByRole('button', { name: 'Salvar nome' }).click();
    // O link fica no item da Acolhida, que agora é o primeiro.
    await page
      .getByRole('list', { name: 'Músicas de Acolhida' })
      .getByRole('button', { name: `Adicionar link de referência de ${SONG}` })
      .click();
    await page.getByLabel(`Link de referência de ${SONG}`, { exact: true }).fill(VIDEO);
    await page.getByRole('button', { name: 'Usar link' }).click();
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.getByText('Rascunho salvo.')).toBeVisible();

    await page.reload();
    await expect(main.getByText('Referência: YouTube')).toBeVisible();
    await expect(main.getByText(PERIOD)).toBeVisible();
    await expect(main.getByText('10:00, término às 16:00')).toBeVisible();
    await expect(main.getByRole('heading', { level: 3 })).toHaveText(['Acolhida', 'Adoração']);
    await expect(
      page.getByRole('list', { name: 'Músicas de Adoração' }).getByRole('listitem'),
    ).toHaveCount(2);
    await check(page, 'retreat-draft', width);

    await page.getByRole('button', { name: 'Publicar repertório' }).click();
    await page
      .getByRole('dialog', { name: 'Publicar repertório' })
      .getByRole('button', { name: 'Publicar', exact: true })
      .click();
    await expect(page.getByText('Repertório publicado.')).toBeVisible();
    await page.getByRole('link', { name: 'Abrir modo músico' }).click();

    const stage = page.getByTestId('stage');
    await expect(stage.getByText('1 de 3')).toBeVisible();
    await expect(stage.getByText('Acolhida')).toBeVisible();
    const open = stage.getByRole('button', { name: 'Abrir no YouTube' });
    await expect(open).toBeHidden();
    await stage.getByRole('checkbox', { name: 'Modo ensaio' }).check();
    await expect(open).toBeEnabled();
    await page.getByRole('button', { name: 'Próxima' }).click();
    // A outra ocorrência da mesma música não tem link.
    await expect(open).toBeHidden();
    await expect(stage.getByText('Adoração')).toBeVisible();
    await check(page, 'retreat-stage', width);

    await page.goto('/events');
    await expect(main.getByRole('link', { name: /Retiro de teste/ })).toContainText(PERIOD);
  });
}
