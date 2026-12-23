import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'senha-do-teste-e2e';
export const SONG = 'Caminho de Teste';

/** O Início não repete o nome do espaço: quem o diz é o seletor, no topo ou na barra lateral. */
export async function expectActiveSpace(page: Page, name: string) {
  const selector = page.getByLabel('Ministério em uso').filter({ visible: true });
  await expect(selector.locator('option:checked')).toHaveText(name);
}

/** Aba ou navegador novo abre no "Meu espaço": a pessoa escolhe o ministério no seletor. */
export async function chooseSpace(page: Page, name: string) {
  await expectActiveSpace(page, 'Meu espaço');
  await page
    .getByLabel('Ministério em uso')
    .filter({ visible: true })
    .selectOption({ label: name });
  await expectActiveSpace(page, name);
}

export async function signUp(page: Page, name: string, email: string) {
  await page.goto('/sign-up');
  await page.getByLabel('Nome').fill(name);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirme a senha', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
}

export async function openNotifications(page: Page) {
  await page.goto('/profile');
  await page.getByRole('link', { name: /Notificações/ }).click();
  await expect(page).toHaveURL(/\/profile\/notifications$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Notificações' })).toBeVisible();
}

/** Sair fica no fim do Perfil no celular e na barra lateral no computador. */
export async function signOut(page: Page) {
  const wide = (page.viewportSize()?.width ?? 0) >= 1024;
  if (!wide) await page.goto('/profile');
  const name = wide ? 'Sair' : 'Sair da conta';
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible();
}

/** A coordenação cria ministério e evento, publica o repertório e devolve o código do convite. */
export async function publishSetlistAndInvite(
  coordinator: Page,
  options: { ministry: string; eventTitle: string; date: string },
): Promise<string> {
  await coordinator.goto('/ministries/join');
  await coordinator.getByLabel('Nome do ministério').fill(options.ministry);
  await coordinator.getByRole('button', { name: 'Criar ministério' }).click();
  await expect(coordinator.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
  await coordinator.goto('/events/new');
  await coordinator.getByLabel('Título').fill(options.eventTitle);
  await coordinator.getByLabel('Data').fill(options.date);
  await coordinator.getByLabel('Local').fill('Matriz');
  await coordinator.getByRole('button', { name: 'Criar evento' }).click();
  await expect(
    coordinator.getByRole('heading', { level: 1, name: options.eventTitle }),
  ).toBeVisible();
  await coordinator.getByRole('button', { name: 'Adicionar música em Entrada' }).click();
  await coordinator
    .getByRole('dialog', { name: 'Adicionar música: Entrada' })
    .getByRole('button', { name: `Escolher ${SONG}` })
    .click();
  await coordinator.getByRole('button', { name: 'Salvar rascunho' }).click();
  await expect(coordinator.getByText('Rascunho salvo.')).toBeVisible();
  await coordinator.getByRole('button', { name: 'Publicar repertório' }).click();
  await coordinator
    .getByRole('dialog', { name: 'Publicar repertório' })
    .getByRole('button', { name: 'Publicar', exact: true })
    .click();
  await expect(coordinator.getByText('Repertório publicado.')).toBeVisible();
  await coordinator.goto('/');
  await coordinator
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link', { name: 'Ministério' })
    .click();
  await coordinator.getByRole('button', { name: 'Gerar convite' }).click();
  return (await coordinator.locator('code').first().innerText()).trim();
}

export async function joinMinistry(musician: Page, code: string) {
  await musician.goto('/ministries/join');
  await musician.getByLabel('Código do convite').fill(code);
  await musician.getByRole('button', { name: 'Ver convite' }).click();
  await musician.getByRole('button', { name: 'Entrar no ministério' }).click();
  await expect(musician.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
}

/** Quantas cópias o IndexedDB deste navegador guarda, somadas as bases das contas. */
export async function copiesOnDevice(page: Page): Promise<number> {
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

/**
 * Pronto para abrir sem rede: worker ativo e a entrada guardada. Não se confere
 * `controller`, que no Firefox fica vazio numa página que o worker não intercepta.
 */
export async function offlineShellReady(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        return !!registration?.active && !!(await caches.match('/offline'));
      }),
    )
    .toBe(true);
}
