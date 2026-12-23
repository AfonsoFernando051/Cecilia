/**
 * BR42 e BR43 com dados reais: a repetição cria um evento por data, cada um com o próprio
 * repertório. "Só esta data", "Esta e as seguintes" e "Encerrar a repetição" ficam no servidor.
 */
import { expect, test, type Page } from '@playwright/test';
import { check } from './accessible';
import { signUp, SONG } from './journeys';

const TITLE = 'Missa de sexta';
const FEAST = 'Missa da padroeira';
const MINISTRY = 'Coro das sextas';
const ZONE = 'America/Sao_Paulo';
const DAY_MS = 24 * 60 * 60 * 1000;

/** A sexta-feira de daqui a uma semana ou mais, e as seguintes, no relógio de verdade. */
function friday(index: number) {
  const inAWeek = new Date(Date.now() + 7 * DAY_MS);
  const untilFriday = (5 - inAWeek.getUTCDay() + 7) % 7;
  const date = new Date(inAWeek.getTime() + (untilFriday + index * 7) * DAY_MS);
  const iso = date.toISOString().slice(0, 10);
  const day = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', timeZone: 'UTC' }).format(date);
  const month = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(date);
  return { iso, name: `${day} de ${month}` };
}

/** Título e hora local de cada evento do ministério, como o servidor os guarda. */
async function agenda(page: Page): Promise<[string, string][]> {
  const read = async <T>(path: string) =>
    (await (await page.request.get(`/api/v1${path}`)).json()) as T;
  const spaces = await read<{ ministry: { id: string; name: string } }[]>('/ministries');
  const choir = spaces.find(({ ministry }) => ministry.name === MINISTRY);
  const events = await read<{ title: string; startsAt: string }[]>(
    `/ministries/${choir?.ministry.id}/events`,
  );
  const local = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short', timeZone: ZONE });
  return events.map(({ title, startsAt }) => [title, local.format(new Date(startsAt))]);
}

for (const width of [390, 1440]) {
  test(`a mass repeated every friday has one setlist per date at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const main = page.getByRole('main');
    const openDate = async (index: number, title: string) => {
      await page.goto('/events');
      const link = new RegExp(`${friday(index).name}( de \\d{4})? ${title}`);
      await main.getByRole('link', { name: link }).first().click();
      await expect(main.getByRole('heading', { level: 1, name: title })).toBeVisible();
    };
    await signUp(page, 'Pessoa da repetição', `repete-${width}-${Date.now()}@example.test`);
    await page.goto('/ministries/join');
    await page.getByLabel('Nome do ministério').fill(MINISTRY);
    await page.getByRole('button', { name: 'Criar ministério' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();

    await page.goto('/events/new');
    await main.getByLabel('Título').fill(TITLE);
    await main.getByLabel('Data', { exact: true }).fill(friday(0).iso);
    await main.getByLabel('Horário', { exact: true }).fill('17:00');
    await main.getByLabel('Local').fill('Igreja matriz (fictícia)');
    await main
      .getByLabel('Repetir', { exact: true })
      .selectOption({ label: 'Toda semana na sexta-feira' });
    await check(page, 'recurrence-form', width);
    await main.getByRole('button', { name: 'Criar evento' }).click();
    await expect(main.getByRole('heading', { level: 1, name: TITLE })).toBeVisible();
    await expect(main.getByText('Toda semana na sexta-feira, às 17:00')).toBeVisible();

    // O repertório publicado na primeira sexta não aparece na segunda.
    await page.getByRole('button', { name: 'Adicionar música em Entrada' }).click();
    await page
      .getByRole('dialog', { name: 'Adicionar música: Entrada' })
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
    await check(page, 'recurrence-occurrence', width);
    await openDate(1, TITLE);
    await expect(main.getByRole('button', { name: 'Adicionar música em Entrada' })).toBeVisible();
    await expect(main.getByText(/Publicado: revisão/)).toBeHidden();
    await expect(main.getByRole('link', { name: SONG })).toBeHidden();

    // Só esta data: a quarta sexta muda de nome, e as outras não.
    await openDate(3, TITLE);
    await main.getByRole('link', { name: 'Editar evento' }).click();
    await expect(main.getByText(/vale só para esta data/)).toBeVisible();
    await main.getByLabel('Título').fill(FEAST);
    await main.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(main.getByRole('heading', { level: 1, name: FEAST })).toBeVisible();

    // Esta e as seguintes: às 19h da terceira em diante, sem mexer na editada à parte.
    await openDate(2, TITLE);
    await main.getByRole('button', { name: 'Mais ações do evento' }).click();
    await main.getByRole('button', { name: 'Mudar a repetição' }).click();
    await main.getByLabel('Horário', { exact: true }).fill('19:00');
    await check(page, 'recurrence-change', width);
    await main.getByRole('button', { name: 'Salvar a repetição' }).click();
    await expect(main.getByText('Toda semana na sexta-feira, às 19:00')).toBeVisible();

    expect((await agenda(page)).slice(0, 5)).toEqual([
      [TITLE, '17:00'],
      [TITLE, '17:00'],
      [TITLE, '19:00'],
      [FEAST, '17:00'],
      [TITLE, '19:00'],
    ]);

    // Encerrar a partir da quinta: ela e as seguintes, vazias, saem da agenda.
    await openDate(4, TITLE);
    await main.getByRole('button', { name: 'Mais ações do evento' }).click();
    await main.getByRole('button', { name: 'Encerrar a repetição' }).click();
    await page
      .getByRole('dialog', { name: 'Encerrar a repetição?' })
      .getByRole('button', { name: 'Encerrar a repetição' })
      .click();
    await expect(page).toHaveURL(/\/events$/);
    await expect(main.getByRole('link', { name: new RegExp(FEAST) })).not.toHaveCount(0);
    expect(await agenda(page)).toEqual([
      [TITLE, '17:00'],
      [TITLE, '17:00'],
      [TITLE, '19:00'],
      [FEAST, '17:00'],
    ]);
    await check(page, 'recurrence-agenda', width);
  });
}
