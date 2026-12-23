import { expect, type Page } from '@playwright/test';

const SIDEBAR_WIDTH = 1024;

/**
 * Vai a uma seção pela barra e só devolve quando a tela dela está no lugar. As telas repetem links:
 * o Início também leva à próxima missa e a "Contribuir com cifra". Um clique dado antes da troca
 * acerta a tela anterior ou, se ela troca no meio do clique, o que ficou embaixo do ponteiro: em
 * 1440 px, outro evento.
 */
export async function openSection(page: Page, name: 'Eventos' | 'Biblioteca') {
  const wide = (page.viewportSize()?.width ?? 0) >= SIDEBAR_WIDTH;
  await page
    .getByRole('navigation', { name: wide ? 'Principal' : 'Seções' })
    .getByRole('link', { name })
    .click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}
