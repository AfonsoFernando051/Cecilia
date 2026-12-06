import { expect, test, type Page } from '@playwright/test';
import { check } from './accessible';

const PASSWORD = 'senha-do-teste-e2e';
const SONG = 'Caminho de Teste';

async function signUp(page: Page, name: string, email: string) {
  await page.goto('/sign-up');
  await page.getByLabel('Nome').fill(name);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Bem-vindo/ })).toBeVisible();
}

async function signIn(page: Page, email: string) {
  await page.goto('/sign-in');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
}

/** Quantas cópias cada base do IndexedDB deste navegador guarda, pelo nome da base. */
async function copiesOnDevice(page: Page): Promise<Record<string, number>> {
  return page.evaluate(async () => {
    const found: Record<string, number> = {};
    for (const { name } of await indexedDB.databases()) {
      if (!name?.startsWith('missa-offline-')) continue;
      found[name] = await new Promise<number>((resolve, reject) => {
        const open = indexedDB.open(name);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const database = open.result;
          const count = database.transaction('current').objectStore('current').count();
          count.onerror = () => reject(count.error);
          count.onsuccess = () => {
            database.close();
            resolve(count.result);
          };
        };
      });
    }
    return found;
  });
}

/** O que o aparelho lembra de quem entrou (para abrir o app sem rede), ou null. */
const rememberedIdentity = (page: Page) =>
  page.evaluate(() => window.localStorage.getItem('missa-identity'));

const total = (copies: Record<string, number>) =>
  Object.values(copies).reduce((sum, count) => sum + count, 0);

async function leave(page: Page) {
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Sair da conta' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible();
}

for (const { width, theme } of [
  { width: 390, theme: 'dark' },
  { width: 1440, theme: 'light' },
] as const) {
  test(`copies stay on the device, per account, at ${width}px in ${theme} mode`, async ({
    page,
  }) => {
    const unique = `${width}-${Date.now()}`;
    const coordinator = `copias-${unique}@example.test`;
    const musician = `copista-${unique}@example.test`;
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });

    // Um repertório publicado pela coordenação.
    await signUp(page, 'Coordenadora E2E', coordinator);
    await page.getByLabel('Nome do ministério').fill('Coro das cópias');
    await page.getByRole('button', { name: 'Criar ministério' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
    await page.goto('/events/new');
    await page.getByLabel('Título').fill('Missa das cópias');
    await page.getByLabel('Data').fill('2027-01-10');
    await page.getByLabel('Local').fill('Matriz');
    await page.getByRole('button', { name: 'Criar evento' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Missa das cópias' })).toBeVisible();
    const eventUrl = page.url();
    await page.getByRole('button', { name: 'Adicionar em Entrada' }).click();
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

    // O convite para o músico que entrará depois, neste mesmo navegador.
    await page.goto('/');
    const menu = page.getByRole('navigation', { name: width >= 1024 ? 'Principal' : 'Seções' });
    await menu.getByRole('link', { name: 'Ministério' }).click();
    await page.getByRole('button', { name: 'Gerar convite' }).click();
    const code = (await page.locator('code').first().innerText()).trim();

    // Baixar guarda a cópia neste aparelho, sem rótulo de simulação.
    await page.goto('/downloads');
    await expect(page.getByText(/As cópias ficam neste aparelho/)).toBeVisible();
    await expect(page.getByText(/simulad/i)).toHaveCount(0);
    expect(total(await copiesOnDevice(page))).toBe(0);
    await page.getByRole('button', { name: 'Baixar repertório' }).click();
    await expect(page.getByText(/Baixado · revisão 1/)).toBeVisible();
    await expect(page.getByText(/Vale até/)).toBeVisible();
    await check(page, 'downloads', width);
    expect(total(await copiesOnDevice(page))).toBe(1);

    // Recarregar e abrir em outra aba não perde a cópia: ela vem do aparelho.
    await page.reload();
    await expect(page.getByText(/Baixado · revisão 1/)).toBeVisible();
    const another = await page.context().newPage();
    await another.goto('/downloads');
    await expect(another.getByText(/Baixado · revisão 1/)).toBeVisible();
    await another.close();

    // O modo músico abre a cópia do aparelho.
    await page.goto(eventUrl);
    await page.getByRole('link', { name: 'Abrir modo músico' }).click();
    await expect(page.getByRole('heading', { level: 1, name: SONG })).toBeVisible();
    await expect(page.getByText('Cópia baixada')).toBeVisible();
    await expect(page.getByText('Lendo do servidor')).toHaveCount(0);

    // Sem o servidor, o shell não abre, mas a cópia do aparelho abre e toca (ADR-016, ADR-017).
    expect(await rememberedIdentity(page)).toContain('Coordenadora E2E');
    await page.route('**/api/v1/**', (route) => route.abort());
    await page.goto('/');
    await expect(page.getByText('Sem conexão')).toBeVisible();
    await page.getByRole('link', { name: 'Abrir as cópias deste aparelho' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Cópias neste aparelho' }),
    ).toBeVisible();
    await expect(page.getByText('Missa das cópias')).toBeVisible();
    await check(page, 'offline-copies', width);
    await page.getByRole('link', { name: 'Abrir modo músico' }).click();
    await expect(page.getByRole('heading', { level: 1, name: SONG })).toBeVisible();
    await expect(page.getByText('Cópia baixada')).toBeVisible();
    await page.unroute('**/api/v1/**');

    // A sessão termina sem sair da conta: quem entra depois não vê a cópia da outra pessoa.
    await page.context().clearCookies();
    await signUp(page, 'Músico E2E', musician);
    await page.getByLabel('Código do convite').fill(code);
    await page.getByRole('button', { name: 'Entrar no ministério' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
    await page.goto('/downloads');
    await expect(page.getByText('Ainda não baixado.')).toBeVisible();
    await expect(page.getByText(/Baixado · revisão/)).toHaveCount(0);
    expect(total(await copiesOnDevice(page))).toBe(1);

    // Sair da conta apaga as cópias dela, e só as dela.
    await leave(page);
    expect(total(await copiesOnDevice(page))).toBe(1);
    await signIn(page, coordinator);
    await page.goto('/downloads');
    await expect(page.getByText(/Baixado · revisão 1/)).toBeVisible();
    await leave(page);
    expect(total(await copiesOnDevice(page))).toBe(0);
    expect(await rememberedIdentity(page)).toBeNull();
  });
}
