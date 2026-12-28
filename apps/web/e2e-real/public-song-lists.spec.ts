import { expect, test } from '@playwright/test';

test('the song lists come from the server, without an account and without the sheet', async ({
  page,
  request,
}) => {
  const html = await (await request.get('/musicas/entrada')).text();
  expect(html).toContain('Caminho de Teste');
  expect(await (await request.get('/sitemap.xml')).text()).toContain('/musicas/entrada</loc>');

  await page.goto('/musicas');
  await page.getByRole('link', { name: 'Entrada', exact: true }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Cantos de entrada para a missa' }),
  ).toBeVisible();
  await expect(page.getByText('Caminho de Teste')).toBeVisible();

  // A lista não abre a Biblioteca: a cifra continua pedindo conta (RF05).
  await expect(page.getByRole('link', { name: /Caminho de Teste/ })).toHaveCount(0);
  expect((await request.get('/api/v1/songs?query=caminho')).status()).toBe(401);
});
