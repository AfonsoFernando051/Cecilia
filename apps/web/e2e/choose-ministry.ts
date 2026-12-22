import { expect, type Page } from '@playwright/test';

/** Entrar abre o "Meu espaço"; as jornadas de um ministério começam escolhendo-o no seletor. */
export async function chooseMinistry(page: Page) {
  const selector = page.getByLabel('Ministério em uso').filter({ visible: true });
  await expect(selector.locator('option:checked')).toHaveText('Meu espaço');
  await selector.selectOption({ index: 0 });
  await expect(selector.locator('option:checked')).not.toHaveText('Meu espaço');
}
