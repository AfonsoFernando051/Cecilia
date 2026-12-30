import { expect, test, type Page } from '@playwright/test';
import { check } from './accessible';
import { chooseSpace, offlineShellReady, signOut } from './journeys';
import { cutApi, cutNetwork, restoreApi, restoreNetwork, serverBackToNormal } from './network';
import { openKeyPanel } from '../e2e/open-key-panel';

const PASSWORD = 'senha-do-teste-e2e';
const SONG = 'Caminho de Teste';
const SECOND_SONG = 'Comunhão de Teste';

async function signUp(page: Page, name: string, email: string) {
  await page.goto('/sign-up');
  await page.getByLabel('Nome').fill(name);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirme a senha', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
}

async function signIn(page: Page, email: string) {
  await page.goto('/sign-in');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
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

/** Os caminhos que o service worker guardou no Cache Storage. */
const shellCachePaths = (page: Page) =>
  page.evaluate(async () => {
    const paths: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) paths.push(new URL(request.url).pathname);
    }
    return paths;
  });

/** Páginas públicas que o worker guarda além dos arquivos do build (ADR-021 e ADR-033). */
const PUBLIC_SHELL = ['/offline', '/metronome', '/tuner', '/tuner-worklet.js'];

/** Só a entrada pública, o afinador e os arquivos do build: nada de API, de conta ou de música. */
const expectOnlyPublicShell = (paths: string[]) =>
  expect(
    paths.filter((path) => !PUBLIC_SHELL.includes(path) && !path.startsWith('/_next/static/')),
  ).toEqual([]);

test.afterEach(serverBackToNormal);

for (const { width, theme } of [
  { width: 390, theme: 'dark' },
  { width: 1440, theme: 'light' },
] as const) {
  test(`copies stay on the device, per account, at ${width}px in ${theme} mode`, async ({
    page,
    browserName,
  }) => {
    const unique = `${width}-${Date.now()}`;
    const coordinator = `copias-${unique}@example.test`;
    const musician = `copista-${unique}@example.test`;
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });

    // Um repertório publicado pela coordenação.
    await signUp(page, 'Coordenadora E2E', coordinator);
    await page.goto('/ministries/join');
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
    for (const [moment, song] of [
      ['Entrada', SONG],
      ['Comunhão', SECOND_SONG],
    ]) {
      await page.getByRole('button', { name: `Adicionar música em ${moment}` }).click();
      await page
        .getByRole('dialog', { name: `Adicionar música: ${moment}` })
        .getByRole('button', { name: `Escolher ${song}` })
        .click();
    }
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
    await chooseSpace(another, 'Coro das cópias');
    await expect(another.getByText(/Baixado · revisão 1/)).toBeVisible();
    await another.close();

    // Fechar a aba e reabrir a aplicação com toda a rede desligada.
    if (width === 390) {
      const context = page.context();
      const homeUrl = new URL('/', eventUrl).href;
      await offlineShellReady(page);
      const cachedPaths = await shellCachePaths(page);
      expect(cachedPaths).toContain('/offline');
      expectOnlyPublicShell(cachedPaths);
      await page.close();
      await cutNetwork(context, browserName);
      const reopened = await context.newPage();
      await reopened.setViewportSize({ width, height: 900 });
      await reopened.emulateMedia({ colorScheme: theme });
      await reopened.goto(homeUrl);
      await expect(reopened).toHaveURL(/\/offline$/);
      await expect(reopened.getByText('Missa das cópias')).toBeVisible();
      await reopened.getByRole('link', { name: 'Abrir modo músico' }).click();
      await expect(reopened.getByRole('heading', { level: 1, name: SONG })).toBeVisible();
      await expect(reopened.getByText('Cópia baixada')).toBeVisible();
      await reopened.getByRole('button', { name: 'Próxima' }).click();
      await expect(reopened.getByRole('heading', { level: 1, name: SECOND_SONG })).toBeVisible();
      await openKeyPanel(reopened);
      await reopened.getByRole('button', { name: 'Subir meio tom' }).click();
      await expect(reopened.getByText(/Tom pessoal/)).toBeVisible();
      // O afinador abre sem rede e volta para a mesma música (ADR-033).
      await reopened.getByRole('link', { name: 'Abrir o afinador' }).click();
      await expect(reopened.getByRole('heading', { level: 1, name: 'Afinador' })).toBeVisible();
      await reopened.getByRole('link', { name: 'Voltar' }).click();
      await expect(reopened.getByRole('heading', { level: 1, name: SECOND_SONG })).toBeVisible();
      await reopened.getByRole('link', { name: 'Sair do modo músico' }).click();
      await expect(reopened.getByText('Missa das cópias')).toBeVisible();
      await restoreNetwork(context);
      page = reopened;
    }

    // O modo músico abre a cópia do aparelho.
    await page.goto(eventUrl);
    await page.getByRole('link', { name: 'Abrir modo músico' }).click();
    await expect(page.getByRole('heading', { level: 1, name: SONG })).toBeVisible();
    await expect(page.getByText('Cópia baixada')).toBeVisible();
    await expect(page.getByText('Lendo do servidor')).toHaveCount(0);

    // Com a API inacessível, a mensagem do painel leva às cópias do aparelho (ADR-017).
    expect(await rememberedIdentity(page)).toContain('Coordenadora E2E');
    await cutApi(page.context());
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
    await restoreApi(page.context());

    // A sessão termina sem sair da conta: quem entra depois não vê a cópia da outra pessoa.
    await page.context().clearCookies();
    await signUp(page, 'Músico E2E', musician);
    await page.goto('/ministries/join');
    await page.getByLabel('Código do convite').fill(code);
    await page.getByRole('button', { name: 'Ver convite' }).click();
    await page.getByRole('button', { name: 'Entrar no ministério' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
    await page.goto('/downloads');
    await expect(page.getByText('Ainda não baixado.')).toBeVisible();
    await expect(page.getByText(/Baixado · revisão/)).toHaveCount(0);
    expect(total(await copiesOnDevice(page))).toBe(1);

    // Sair da conta apaga as cópias dela, e só as dela.
    await signOut(page);
    expect(total(await copiesOnDevice(page))).toBe(1);
    // Entrar de novo começa no "Meu espaço", mesmo na aba em que o ministério estava escolhido.
    await signIn(page, coordinator);
    await page.goto('/downloads');
    await chooseSpace(page, 'Coro das cópias');
    await expect(page.getByText(/Baixado · revisão 1/)).toBeVisible();
    await signOut(page);
    expect(total(await copiesOnDevice(page))).toBe(0);
    expect(await rememberedIdentity(page)).toBeNull();
    if (width === 390) {
      const afterSignOut = await shellCachePaths(page);
      expect(afterSignOut).toContain('/offline');
      expectOnlyPublicShell(afterSignOut);
    }
  });
}
