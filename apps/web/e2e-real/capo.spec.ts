import { expect, test } from '@playwright/test';
import { signUp, SONG } from './journeys';
import { changeCapo } from './capo';
import { check } from './accessible';
import { openKeyPanel } from '../e2e/open-key-panel';

test('keeps the chosen sound and capo across a playlist reload and playback', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUp(page, 'Pessoa do Capotraste', `capo-${Date.now()}@example.test`);
  await page.goto('/songs');
  await page.getByLabel('Buscar por título ou artista').fill('caminho');
  await expect(page).toHaveURL(/q=caminho/);
  await expect(page.getByText('1 música', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /Comunhão de Teste/ })).toHaveCount(0);
  await page.getByRole('link', { name: new RegExp(SONG) }).click();
  await expect(page.getByRole('heading', { level: 1, name: SONG })).toBeVisible();
  await page.getByLabel('Tom para leitura').selectOption('D');
  await changeCapo(page, 0, 2, 'C');
  const hint = page.getByText('Tom D · Capotraste na 2ª casa · Toque em C', { exact: true });
  await expect(hint).toBeVisible();
  await page.getByRole('button', { name: 'Adicionar à playlist' }).click();
  await page.getByLabel('Nome da playlist').fill('Ensaio com capo');
  await page.getByRole('button', { name: 'Criar e adicionar' }).click();
  await expect(page.getByText('Adicionada a "Ensaio com capo".')).toBeVisible();
  await page.goto('/playlists');
  await expect(
    page.getByRole('link', { name: 'Tocar Ensaio com capo', exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Ensaio com capo 1 música', exact: true }).click();
  await page.getByRole('button', { name: 'Tom e capotraste' }).click();
  await check(page, 'capo', 390);
  await changeCapo(page, 2, 0, 'D');
  await page.getByRole('button', { name: 'Salvar ajuste' }).click();
  await expect(page.getByRole('button', { name: 'Tom e capotraste' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Tom e capotraste' }).click();
  await expect(page.getByRole('button', { name: 'Capotraste: Sem capo', exact: true })).toHaveText(
    'Sem capo',
  );
  await expect(page.getByLabel('Tom que soa')).toHaveValue('D');
  await changeCapo(page, 0, 2, 'C');
  await page.getByRole('button', { name: 'Salvar ajuste' }).click();
  await expect(page.getByRole('button', { name: 'Tom e capotraste' })).toBeVisible();
  await page.getByRole('link', { name: 'Abrir no modo músico' }).click();
  await expect(page.getByText('Capo 2', { exact: true })).toBeVisible();
  await openKeyPanel(page);
  await expect(hint).toBeVisible();
});
