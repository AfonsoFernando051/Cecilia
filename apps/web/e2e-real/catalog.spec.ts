import { expect, test, type Browser, type Page } from '@playwright/test';
import { changeCapo } from './capo';
import { check } from './accessible';
import { openKeyPanel } from '../e2e/open-key-panel';

const PASSWORD = 'senha-do-teste-e2e';
const SONG = 'Caminho de Teste';

async function signUp(page: Page, name: string, email: string) {
  await page.goto('/sign-up');
  await page.getByLabel('Nome').fill(name);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirme a senha', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
}

async function newPerson(browser: Browser, width: number, name: string, email: string) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  await signUp(page, name, email);
  return { context, page };
}

for (const { width, theme } of [
  { width: 390, theme: 'dark' },
  { width: 1440, theme: 'light' },
] as const) {
  test(`library, setlist and musician mode at ${width}px in ${theme} mode`, async ({
    page,
    browser,
  }) => {
    const unique = `${width}-${Date.now()}`;
    const wide = width >= 1024;
    const menu = () => page.getByRole('navigation', { name: wide ? 'Principal' : 'Seções' });
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await signUp(page, 'Coordenadora E2E', `catalogo-${unique}@example.test`);
    await page.goto('/ministries/join');
    await page.getByLabel('Nome do ministério').fill('Coro do catálogo');
    await page.getByRole('button', { name: 'Criar ministério' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();

    // A biblioteca vem do servidor, sem acento na busca.
    await menu().getByRole('link', { name: 'Biblioteca' }).click();
    await expect(
      page.getByText('Cifras publicadas para qualquer pessoa cadastrada.'),
    ).toBeVisible();
    await page.getByLabel('Buscar por título ou artista').fill('caminho');
    await expect(page.getByRole('link', { name: new RegExp(SONG) })).toBeVisible();
    await expect(page.getByRole('link', { name: /Comunhão de Teste/ })).toHaveCount(0);
    await check(page, 'library', width);
    await page.getByRole('link', { name: new RegExp(SONG) }).click();
    await expect(page.getByRole('heading', { level: 1, name: SONG })).toBeVisible();
    await check(page, 'song', width);

    // Um evento novo, com repertório montado a partir das sugestões do momento.
    await page.goto('/events/new');
    await page.getByLabel('Título').fill('Missa do catálogo');
    await page.getByLabel('Data').fill('2027-01-10');
    await page.getByLabel('Local').fill('Matriz');
    await page.getByRole('button', { name: 'Criar evento' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Missa do catálogo' })).toBeVisible();
    const eventUrl = page.url();
    await expect(page.getByRole('heading', { level: 2, name: 'Repertório' })).toBeVisible();
    await page.getByRole('button', { name: 'Adicionar música em Entrada' }).click();
    const picker = page.getByRole('dialog', { name: 'Adicionar música: Entrada' });
    await expect(picker.getByText('Indicada para o momento')).toBeVisible();
    await picker.getByRole('button', { name: `Escolher ${SONG}` }).click();
    await expect(page.getByLabel(`Tom de ${SONG}`)).toBeVisible();
    await page.getByLabel(`Tom de ${SONG}`).selectOption('D');
    await changeCapo(page, 0, 2, 'C', `Capotraste de ${SONG}`);
    await expect(page.getByLabel(`Tom de ${SONG}`)).toHaveValue('D');
    const adjustment = 'Tom D · Capotraste na 2ª casa · Toque em C';
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.getByText('Rascunho salvo.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publicar repertório' })).toBeEnabled();
    await check(page, 'setlist', width);

    await page.getByRole('button', { name: 'Publicar repertório' }).click();
    const dialog = page.getByRole('dialog', { name: 'Publicar repertório' });
    await expect(dialog.getByText(/simulad|servidor real/i)).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Publicar', exact: true }).click();
    await expect(page.getByText('Repertório publicado.')).toBeVisible();

    // O modo músico lê do servidor, com o acesso renovado depois de vencer.
    await page.context().clearCookies({ name: 'mm_access' });
    await page.getByRole('link', { name: 'Abrir modo músico' }).click();
    await expect(page.getByRole('heading', { level: 1, name: SONG })).toBeVisible();
    await expect(page.getByText(/Lendo do servidor/)).toHaveCount(0);
    await expect(page.getByText(/simulado/i)).toHaveCount(0);
    await expect(page.getByText('Capo 2', { exact: true })).toBeVisible();
    await openKeyPanel(page);
    await expect(page.getByText(adjustment)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.chord-sheet').getByText('C', { exact: true })).toBeVisible();
    await check(page, 'musician', width);

    // Quem entra por convite lê a publicação, mas não edita.
    await page.goto('/');
    await menu().getByRole('link', { name: 'Ministério' }).click();
    await page.getByRole('button', { name: 'Gerar convite' }).click();
    const code = (await page.locator('code').first().innerText()).trim();
    const guest = await newPerson(browser, width, 'Músico E2E', `musico-${unique}@example.test`);
    await guest.page.goto('/ministries/join');
    await guest.page.getByLabel('Código do convite').fill(code);
    await guest.page.getByRole('button', { name: 'Ver convite' }).click();
    await guest.page.getByRole('button', { name: 'Entrar no ministério' }).click();
    await expect(guest.page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
    await guest.page.goto(eventUrl);
    await expect(guest.page.getByText('Publicado: revisão 1')).toBeVisible();
    await expect(guest.page.getByRole('button', { name: 'Salvar rascunho' })).toHaveCount(0);
    await expect(guest.page.getByText(adjustment)).toBeVisible();
    await guest.context.close();

    // Uma cifra enviada fica pendente: a moderação decide.
    await page.goto('/songs/new');
    await page.getByLabel('Título', { exact: true }).fill('Cifra enviada');
    await page.getByLabel('Artista ou autor').fill('Autor E2E');
    await page.getByLabel('Cifra em ChordPro').fill('[G]Letra fictícia');
    await page.getByRole('checkbox', { name: /Declaro que tenho autorização/ }).check();
    await page.getByRole('button', { name: 'Enviar para moderação' }).click();
    await expect(page.getByRole('heading', { name: 'Cifra enviada', exact: true })).toBeVisible();
    await expect(page.getByText(/aguarda moderação/)).toBeVisible();
  });
}
