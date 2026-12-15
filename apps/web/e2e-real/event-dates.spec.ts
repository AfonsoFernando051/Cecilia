/**
 * BR39 com dados reais: o retiro que se repete no ano é um evento só. O repertório publicado numa
 * data é o das outras, e a cópia baixada numa abre sem rede na outra.
 */
import { expect, test, type Page } from '@playwright/test';
import { check } from './accessible';
import { copiesOnDevice, signUp, SONG } from './journeys';
import { cutApi, restoreApi } from './network';

// A API real usa o relógio de verdade: um ano distante não vira "ano atual" nem passado.
const FIRST = 'Sexta-feira, 9 de janeiro de 2099 a domingo, 11 de janeiro de 2099';
const SECOND = 'Sexta-feira, 10 de julho de 2099 a domingo, 12 de julho de 2099';

async function fillPeriod(fields: ReturnType<Page['locator']>, from: string, to: string) {
  await fields.getByLabel('Data de início').fill(from);
  await fields.getByLabel('Data de término').fill(to);
  await fields.getByLabel('Horário de término').fill('16:00');
}

for (const width of [390, 1440]) {
  test(`a retreat repeated in the year has one setlist at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const main = page.getByRole('main');
    const dates = main.getByRole('navigation', { name: 'Datas deste evento' });
    await signUp(page, 'Pessoa do retiro', `datas-${width}-${Date.now()}@example.test`);
    await page.goto('/ministries/join');
    await page.getByLabel('Nome do ministério').fill('Coro dos retiros');
    await page.getByRole('button', { name: 'Criar ministério' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();

    await page.goto('/events/new');
    await main.getByLabel('Tipo de evento').selectOption('retreat');
    await main.getByLabel('Título').fill('Retiro de teste');
    await main.getByLabel('Local').fill('Casa de retiros (fictícia)');
    await fillPeriod(main, '2099-01-09', '2099-01-11');
    await main.getByRole('button', { name: 'Adicionar outra data' }).click();
    await fillPeriod(main.getByRole('group', { name: '2ª data' }), '2099-07-10', '2099-07-12');
    await check(page, 'dates-form', width);
    await main.getByRole('button', { name: 'Criar evento' }).click();
    await expect(dates.getByRole('link')).toHaveCount(2);

    // Publicado em janeiro, vale em julho.
    await page.getByLabel('Nome do novo momento').fill('Acolhida');
    await page.getByRole('button', { name: 'Escolher a primeira música' }).click();
    await page
      .getByRole('dialog', { name: 'Adicionar música: Acolhida' })
      .getByRole('button', { name: `Escolher ${SONG}` })
      .click();
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.getByText('Rascunho salvo.')).toBeVisible();
    await page.getByRole('button', { name: 'Publicar repertório' }).click();
    await page
      .getByRole('dialog', { name: 'Publicar repertório' })
      .getByRole('button', { name: 'Publicar', exact: true })
      .click();
    await expect(page.getByText('Repertório publicado.')).toBeVisible();
    await dates.getByRole('link', { name: SECOND }).click();
    await expect(dates.getByRole('link', { name: SECOND })).toHaveAttribute('aria-current', 'page');
    await expect(main.getByText('Publicado: revisão 1')).toBeVisible();
    await expect(main.getByRole('link', { name: SONG })).toBeVisible();

    // A cópia baixada em julho é a de janeiro, e toca sem a API.
    await main.getByRole('button', { name: 'Baixar para tocar sem internet' }).click();
    await expect(main.getByText(/Baixado · revisão 1/)).toBeVisible();
    await dates.getByRole('link', { name: FIRST }).click();
    await expect(dates.getByRole('link', { name: FIRST })).toHaveAttribute('aria-current', 'page');
    await expect(main.getByText(/Baixado · revisão 1/)).toBeVisible();
    expect(await copiesOnDevice(page)).toBe(1);
    await check(page, 'dates-event', width);
    await cutApi(page.context());
    await main.getByRole('link', { name: 'Abrir modo músico' }).click();
    await expect(page.getByRole('heading', { level: 1, name: SONG })).toBeVisible();
    await expect(page.getByText('Cópia baixada')).toBeVisible();
    await restoreApi(page.context());

    // O título é do evento: mudar numa data muda na outra.
    await page.getByRole('link', { name: 'Sair do modo músico' }).click();
    await main.getByRole('link', { name: 'Editar evento' }).click();
    await expect(main.getByText(/O título vale para todas/)).toBeVisible();
    await main.getByLabel('Título').fill('Retiro de teste (novo nome)');
    await main.getByRole('button', { name: 'Salvar alterações' }).click();
    await dates.getByRole('link', { name: SECOND }).click();
    await expect(dates.getByRole('link', { name: SECOND })).toHaveAttribute('aria-current', 'page');
    await expect(
      main.getByRole('heading', { level: 1, name: 'Retiro de teste (novo nome)' }),
    ).toBeVisible();

    // Nos downloads, o evento aparece uma vez.
    await page.goto('/downloads');
    const published = main.getByRole('list', { name: 'Repertórios publicados' });
    await expect(published.getByRole('listitem')).toHaveCount(1);
    await expect(published).toContainText(`${FIRST} e mais 1 data`);
    await check(page, 'dates-downloads', width);
  });
}
