import { expect, test } from '@playwright/test';
import { signUp, SONG } from './journeys';

for (const path of ['group', 'personal'] as const) {
  test(`first steps in the ${path} space`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signUp(page, 'Pessoa do Guia', `guide-${path}-${Date.now()}@example.test`);
    const guide = page.getByRole('region', { name: 'Primeiros passos' });
    await guide
      .getByRole('button', {
        name: path === 'group' ? 'Preparar com um ministério' : 'Preparar um evento pessoal',
      })
      .click();
    await guide.getByRole('button', { name: 'Dispensar guia' }).click();
    await page.reload();
    await expect(guide).toHaveCount(0);
    await page.getByRole('button', { name: 'Retomar primeiros passos' }).click();
    if (path === 'group') {
      await guide.getByRole('link', { name: 'Ir para criação de ministério' }).click();
      await page.getByLabel('Nome do ministério').fill('Ministério do Guia');
      await page.getByRole('button', { name: 'Criar ministério', exact: true }).click();
    }
    await guide.getByRole('button', { name: 'Ir para criação de evento' }).click();
    await page.getByLabel('Título').fill('Evento do Guia');
    await page.getByLabel('Data').fill('2027-01-10');
    await page.getByLabel('Local').fill('Local de teste');
    await page.getByRole('button', { name: 'Criar evento', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Evento do Guia', level: 1 })).toBeVisible();
    await page.goto('/');
    await guide.getByRole('link', { name: 'Ir para o repertório' }).click();
    await expect(page).toHaveURL(/#setlist-title$/);
    await page.getByRole('button', { name: 'Adicionar música em Entrada' }).click();
    await page.getByRole('button', { name: `Escolher ${SONG}` }).click();
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.getByText('Rascunho salvo.')).toBeVisible();
    await page.goto('/');
    await expect(guide.getByText('Seu evento já tem um repertório salvo.')).toBeVisible();
  });
}
