import type { Page } from '@playwright/test';

/**
 * Busca a música na Biblioteca e a abre pela lista de resultados. A página inicial da Biblioteca
 * pode ter um atalho para a mesma música, que some quando os resultados chegam: um clique nele
 * nesse instante se perde.
 */
export async function openSong(page: Page, title: string) {
  await page.getByLabel('Buscar por título ou artista').fill(title);
  await page
    .getByRole('list', { name: 'Músicas', exact: true })
    .getByRole('link', { name: new RegExp(title) })
    .click();
}
