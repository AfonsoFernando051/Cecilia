import { expect, test } from '@playwright/test';
import { check } from './accessible';
import { SONG, signUp } from './journeys';

test('someone who plays alone prepares an event without a ministry', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await signUp(page, 'Solo E2E', `solo-${Date.now()}@example.test`);

  // Nenhuma escolha depois do cadastro: o espaço pessoal já está aberto.
  await expect(page.getByRole('button', { name: 'Usar sozinho' })).toHaveCount(0);
  await expect(page.getByRole('main').getByText('Meu espaço', { exact: true })).toBeVisible();

  await page.goto('/events/new');
  await page.getByLabel('Título').fill('Estudo da semana');
  await page.getByLabel('Data').fill('2027-01-10');
  await page.getByLabel('Local').fill('Em casa');
  await page.getByRole('button', { name: 'Criar evento' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Estudo da semana' })).toBeVisible();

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
  await page.goto('/downloads');
  await page.getByRole('button', { name: 'Baixar repertório' }).click();
  await expect(page.getByText(/Baixado · revisão 1/)).toBeVisible();

  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Seções' })
    .getByRole('link', { name: 'Ministério' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Meu espaço' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gerar convite' })).toHaveCount(0);
  await check(page, 'personal-space', 390);
});
