import type { Locator, Page } from '@playwright/test';

/** Abre, na barra do modo músico, o painel com tom, capotraste, "Dar o tom" e a voz. */
export async function openKeyPanel(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: /^Tom [A-G][#b]?m?( |$)/ }).click();
  return page.getByRole('group', { name: 'Tom e capotraste' });
}
