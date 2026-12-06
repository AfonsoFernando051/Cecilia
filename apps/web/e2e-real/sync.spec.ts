import { expect, test, type Page } from '@playwright/test';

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

/** Quantas cópias o IndexedDB deste navegador guarda, somadas as bases das contas. */
async function copiesOnDevice(page: Page): Promise<number> {
  return page.evaluate(async () => {
    let total = 0;
    for (const { name } of await indexedDB.databases()) {
      if (!name?.startsWith('missa-offline-')) continue;
      total += await new Promise<number>((resolve, reject) => {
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
    return total;
  });
}

test('reconnecting erases the copy of a member who was removed meanwhile (DEM-021, BR12)', async ({
  page,
  browser,
}) => {
  const unique = `${Date.now()}`;
  await page.setViewportSize({ width: 1440, height: 900 });

  // A coordenação publica um repertório e convida o músico.
  await signUp(page, 'Coordenadora E2E', `sync-coord-${unique}@example.test`);
  await page.getByLabel('Nome do ministério').fill('Coro da conferência');
  await page.getByRole('button', { name: 'Criar ministério' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
  await page.goto('/events/new');
  await page.getByLabel('Título').fill('Missa conferida');
  await page.getByLabel('Data').fill('2027-01-10');
  await page.getByLabel('Local').fill('Matriz');
  await page.getByRole('button', { name: 'Criar evento' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Missa conferida' })).toBeVisible();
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
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link', { name: 'Ministério' })
    .click();
  await page.getByRole('button', { name: 'Gerar convite' }).click();
  const code = (await page.locator('code').first().innerText()).trim();

  // O músico entra e baixa o repertório no aparelho dele.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const musician = await context.newPage();
  await signUp(musician, 'Músico E2E', `sync-musico-${unique}@example.test`);
  await musician.getByLabel('Código do convite').fill(code);
  await musician.getByRole('button', { name: 'Entrar no ministério' }).click();
  await expect(musician.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
  await musician.goto('/downloads');
  await musician.getByRole('button', { name: 'Baixar repertório' }).click();
  await expect(musician.getByText(/Baixado · revisão 1/)).toBeVisible();
  expect(await copiesOnDevice(musician)).toBe(1);

  // Sem conexão com a API, a cópia do aparelho continua aberta e nenhum aviso aparece.
  await musician.route('**/api/v1/**', (route) => route.abort());
  await musician.goto('/');
  await musician.getByRole('link', { name: 'Abrir as cópias deste aparelho' }).click();
  await expect(musician.getByText('Missa conferida')).toBeVisible();
  const notices = musician.getByRole('region', { name: 'Avisos sobre cópias offline' });
  await expect(notices).toHaveCount(0);

  // Enquanto isso, a coordenação remove o músico do ministério.
  await page.reload();
  await page.getByRole('button', { name: 'Remover Músico E2E' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remover membro' }).click();
  await expect(page.getByRole('button', { name: 'Remover Músico E2E' })).toHaveCount(0);

  // A conexão volta: o app confere, apaga a cópia e avisa a pessoa.
  await musician.unroute('**/api/v1/**');
  await musician.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(notices).toContainText(
    'Seu acesso a "Missa conferida" foi retirado. A cópia foi apagada deste aparelho.',
  );
  await expect(musician.getByText('Nenhuma cópia neste aparelho')).toBeVisible();
  expect(await copiesOnDevice(musician)).toBe(0);

  await context.close();
});
