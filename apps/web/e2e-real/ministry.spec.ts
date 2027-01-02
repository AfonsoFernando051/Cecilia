import { expect, test, type Browser, type Page } from '@playwright/test';
import { check } from './accessible';

const PASSWORD = 'senha-do-teste-e2e';

async function newAccount(page: Page, name: string, email: string) {
  await page.goto('/sign-up');
  await page.getByLabel('Nome').fill(name);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirme a senha', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
}

async function otherPerson(browser: Browser, width: number, name: string, email: string) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  await newAccount(page, name, email);
  return { context, page };
}

for (const { width, theme } of [
  { width: 390, theme: 'light' },
  { width: 1440, theme: 'dark' },
] as const) {
  test(`ministry and events at ${width}px in ${theme} mode`, async ({ page, browser }) => {
    const unique = `${width}-${Date.now()}`;
    const wide = width >= 1024;
    const menu = () => page.getByRole('navigation', { name: wide ? 'Principal' : 'Seções' });
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await newAccount(page, 'Coordenadora E2E', `coord-${unique}@example.test`);

    await page.goto('/ministries/join');
    await page.getByLabel('Nome do ministério').fill('Coro E2E');
    await page.getByRole('button', { name: 'Criar ministério' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
    // Os downloads estão ligados neste build (ADR-016); a barra do celular os deixa no perfil,
    // assim como o calendário (ADR-023) e o afinador (ADR-033).
    await expect(menu().getByRole('link')).toHaveText([
      'Início',
      'Eventos',
      ...(wide ? ['Calendário', 'Ministério'] : []),
      'Biblioteca',
      'Playlists',
      ...(wide ? ['Downloads', 'Afinador', 'Metrônomo', 'Treino vocal'] : ['Ministério']),
      'Perfil',
      ...(wide ? ['Manual', 'Baixar o app', 'Apoiar o Cecília'] : []),
    ]);
    await expect(page.getByText(/Protótipo/)).toHaveCount(0);
    await check(page, 'home', width);

    // A escrita com cookie leva o token anti-CSRF; o local novo é gravado com o evento.
    // O ministério ainda não tem eventos: a chamada é a do estado vazio.
    await page.getByRole('link', { name: 'Criar evento' }).click();
    await page.getByLabel('Título').fill('Missa de domingo');
    await page.getByLabel('Data').fill('2027-01-10');
    await page.getByLabel('Local').fill('Salão paroquial — Centro');
    await page.getByRole('button', { name: 'Criar evento' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Missa de domingo' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Repertório' })).toBeVisible();
    await check(page, 'event', width);

    // Os dados são do servidor: continuam depois de recarregar, com o acesso renovado.
    await page.context().clearCookies({ name: 'mm_access' });
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Missa de domingo' })).toBeVisible();
    const eventUrl = page.url();

    await page.getByRole('link', { name: 'Editar evento' }).click();
    await page.getByLabel('Título').fill('Missa de domingo, 10h');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Missa de domingo, 10h' }),
    ).toBeVisible();

    // O próximo evento sugere o local já usado, mesmo digitado sem acento.
    if (!wide) await page.getByRole('link', { name: 'Voltar para Eventos' }).click();
    else await menu().getByRole('link', { name: 'Eventos' }).click();
    await page.getByRole('link', { name: 'Novo evento' }).click();
    await page.getByRole('combobox', { name: 'Local' }).fill('salao');
    await expect(page.getByRole('option', { name: 'Salão paroquial — Centro' })).toBeVisible();

    await page.goto('/');
    await menu().getByRole('link', { name: 'Ministério' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Coro E2E' })).toBeVisible();
    const repertoirePermission = page
      .getByRole('group', { name: 'Músicos', exact: true })
      .getByRole('checkbox', { name: 'Editar repertórios' });
    await repertoirePermission.click();
    await expect(repertoirePermission).toBeChecked();
    await expect(
      page.getByRole('status').filter({ hasText: 'Permissões atualizadas.' }),
    ).toBeInViewport();
    await repertoirePermission.click();
    await expect(repertoirePermission).not.toBeChecked();
    await page.getByRole('button', { name: 'Gerar convite' }).click();
    const code = (await page.locator('code').first().innerText()).trim();
    await check(page, 'ministry', width);

    // Quem não participa não vê o evento, nem pelo endereço direto.
    const stranger = await otherPerson(
      browser,
      width,
      'Pessoa de fora',
      `fora-${unique}@example.test`,
    );
    await stranger.page.goto('/ministries/join');
    await stranger.page.getByLabel('Nome do ministério').fill('Outro coro');
    await stranger.page.getByRole('button', { name: 'Criar ministério' }).click();
    await expect(stranger.page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
    await stranger.page.goto(eventUrl);
    await expect(stranger.page.getByText('Sem permissão')).toBeVisible();
    await expect(stranger.page.getByText('Missa de domingo')).toHaveCount(0);
    await stranger.context.close();

    // Quem recebe o convite entra e vê o mesmo evento, sem poder editá-lo.
    const guest = await otherPerson(browser, width, 'Músico E2E', `musico-${unique}@example.test`);
    await guest.page.goto('/ministries/join');
    await guest.page.getByLabel('Código do convite').fill(code);
    await guest.page.getByRole('button', { name: 'Ver convite' }).click();
    await guest.page.getByRole('button', { name: 'Entrar no ministério' }).click();
    await expect(guest.page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
    await guest.page.goto(eventUrl);
    await expect(
      guest.page.getByRole('heading', { level: 1, name: 'Missa de domingo, 10h' }),
    ).toBeVisible();
    await expect(guest.page.getByRole('link', { name: 'Editar evento' })).toHaveCount(0);

    // O músico sai por conta própria e perde o acesso na hora (BR87).
    await guest.page.goto('/ministries');
    await guest.page.getByRole('main').getByRole('link', { name: 'Coro E2E' }).click();
    await guest.page.getByRole('button', { name: 'Sair do ministério' }).click();
    const leaving = guest.page.getByRole('dialog', { name: 'Sair do ministério' });
    await check(guest.page, 'leave-ministry', width);
    await leaving.getByRole('button', { name: 'Sair', exact: true }).click();
    await expect(guest.page.getByRole('heading', { level: 1, name: 'Ministérios' })).toBeVisible();
    await expect(guest.page.getByRole('link', { name: 'Coro E2E' })).toHaveCount(0);
    await guest.page.goto(eventUrl);
    await expect(guest.page.getByText('Sem permissão')).toBeVisible();
    await guest.context.close();
  });
}
